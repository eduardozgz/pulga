import assert from "node:assert";
import { createHash } from "node:crypto";
import { Readable, Transform } from "node:stream";
import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
} from "@aws-sdk/client-s3";

import type { Upload } from "@app/db";
import { KnownError } from "@app/common/errors";
import { db } from "@app/db";

import { MovieService } from "./movie";
import { storage } from "./s3";
import { WorkerService } from "./worker";

export class UploadService {
  static async create(filename: string, uploaderId: string) {
    const partPrefix = crypto.randomUUID() + "/";

    const { id } = await db.upload.create({
      data: {
        filename,
        partPrefix,
        uploaderId,
        duration: 0,
      },
    });

    return id;
  }

  static async savePart(
    id: string,
    index: number,
    data: Readable,
    sha256sum: string,
    contentLength: number,
  ) {
    const upload = await db.upload.findUniqueOrThrow({
      where: {
        id,
      },
    });

    const hash = createHash("sha256");
    const hashStream = new Transform({
      transform(chunk: Buffer, encoding, callback) {
        hash.update(chunk);
        callback(null, chunk);
      },
    });

    const stream = data.pipe(hashStream);

    await storage.uploads.client.send(
      new PutObjectCommand({
        Bucket: storage.uploads.bucket,
        Key: UploadService.getPartS3Key(upload, index),
        Body: stream,
        ContentLength: contentLength,
      }),
    );

    const digest = hash.digest("hex");

    if (digest !== sha256sum) {
      // The bad data has already replaced the object. Remove it, and forget
      // the part if it was uploaded before, so the client uploads it again.
      await storage.uploads.client.send(
        new DeleteObjectCommand({
          Bucket: storage.uploads.bucket,
          Key: UploadService.getPartS3Key(upload, index),
        }),
      );
      await UploadService.updateUploadedParts(id, "$pull", index);
      throw new KnownError("BAD_REQUEST");
    }

    // A part sent again (a retry after a lost answer) is listed once
    await UploadService.updateUploadedParts(id, "$addToSet", index);

    return upload;
  }

  /**
   * Add a part to the list of stored parts, or remove it, in one atomic
   * update. The list read at the start of a request is old by the time the
   * part is stored, so two requests for the same part that end together
   * would both add it, and a removal could undo the parts stored meanwhile.
   */
  private static async updateUploadedParts(
    id: string,
    change: "$addToSet" | "$pull",
    index: number,
  ) {
    const result = await db.$runCommandRaw({
      update: "upload",
      updates: [
        {
          q: { _id: { $oid: id } },
          u: {
            [change]: { uploadedParts: { $numberLong: String(index) } },
            // A raw command does not set @updatedAt, which the cleanup reads
            $set: { updatedAt: { $date: new Date().toISOString() } },
          },
        },
      ],
    });

    // The upload was deleted while the part was sent
    if (result.n === 0) throw new KnownError("NOT_FOUND");
  }

  static async getPart(
    id: string,
    index: number,
    range?: { start: number; end: number },
  ) {
    const upload = await db.upload.findUniqueOrThrow({
      where: { id },
    });

    const response = await storage.uploads.client.send(
      new GetObjectCommand({
        Bucket: storage.uploads.bucket,
        Key: UploadService.getPartS3Key(upload, index),
        Range: range && `bytes=${range.start}-${range.end}`,
      }),
    );

    const stream = response.Body?.transformToWebStream();

    assert(stream);

    return Readable.fromWeb(stream);
  }

  static getPartS3Key(upload: Upload, index: number) {
    return `${upload.partPrefix}${index}`;
  }

  /**
   * The uploaded parts in file order, with their sizes.
   */
  static async getPartSizes(id: string) {
    const upload = await UploadService.get(id);

    const indexes = [...new Set(upload.uploadedParts)].sort((a, b) => a - b);
    if (indexes.some((partIndex, i) => partIndex !== i)) {
      throw new KnownError("BAD_REQUEST");
    }

    const sizes = new Map<string, number>();
    let continuationToken: string | undefined;
    do {
      const response = await storage.uploads.client.send(
        new ListObjectsV2Command({
          Bucket: storage.uploads.bucket,
          Prefix: upload.partPrefix,
          ContinuationToken: continuationToken,
        }),
      );
      for (const object of response.Contents ?? []) {
        if (object.Key && object.Size !== undefined) {
          sizes.set(object.Key, object.Size);
        }
      }
      continuationToken = response.NextContinuationToken;
    } while (continuationToken);

    return indexes.map((index) => {
      const size = sizes.get(UploadService.getPartS3Key(upload, index));
      assert(size !== undefined, `Part ${index} of upload ${id} is missing`);
      return { index, size };
    });
  }

  static async complete(id: string) {
    await db.upload.findUniqueOrThrow({
      where: { id },
    });

    const probeResult = await WorkerService.getInstance()
      .request("probeUpload", {
        uploadId: id,
      })
      .catch(async (error: unknown) => {
        // The file can never become a movie, so remove the upload now.
        if (
          error instanceof KnownError &&
          error.message === "INVALID_MEDIA_FILE"
        ) {
          await UploadService.delete(id);
        }
        throw error;
      });

    const upload = await db.upload.update({
      where: { id },
      data: {
        completed: true,
        streams: probeResult.streams,
        duration: probeResult.duration,
      },
    });

    await MovieService.create(upload);

    return upload;
  }

  static async get(id: string) {
    const upload = await db.upload.findUniqueOrThrow({
      where: { id },
    });

    return upload;
  }

  static async getAbandoned(olderThan: Date) {
    const uploads = await db.upload.findMany({
      where: {
        updatedAt: {
          lt: olderThan,
        },
        completed: false,
      },
    });

    return uploads;
  }

  static async deleteAllParts(uploadId: string) {
    const upload = await UploadService.get(uploadId);

    // One list page holds at most 1000 parts (about 50 GB of upload)
    let continuationToken: string | undefined;
    do {
      const listResponse = await storage.uploads.client.send(
        new ListObjectsV2Command({
          Bucket: storage.uploads.bucket,
          Prefix: upload.partPrefix,
          ContinuationToken: continuationToken,
        }),
      );

      if (listResponse.Contents && listResponse.Contents.length > 0) {
        await storage.uploads.client.send(
          new DeleteObjectsCommand({
            Bucket: storage.uploads.bucket,
            Delete: {
              Objects: listResponse.Contents.map((obj) => ({ Key: obj.Key })),
            },
          }),
        );
      }

      continuationToken = listResponse.NextContinuationToken;
    } while (continuationToken);
  }

  static async delete(id: string) {
    await UploadService.deleteAllParts(id);
    await db.upload.delete({
      where: { id },
    });
  }
}
