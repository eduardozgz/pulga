import assert from "node:assert";
import { createHash } from "node:crypto";
import { Readable, Transform } from "node:stream";
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
} from "@aws-sdk/client-s3";

import type { Upload } from "@app/db";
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
      throw new Error("Checksum mismatch");
    }

    await db.upload.update({
      where: { id },
      data: {
        uploadedParts: { push: index },
      },
    });

    return upload;
  }

  static async getPart(id: string, index: number) {
    const upload = await db.upload.findUniqueOrThrow({
      where: { id },
    });

    const response = await storage.uploads.client.send(
      new GetObjectCommand({
        Bucket: storage.uploads.bucket,
        Key: UploadService.getPartS3Key(upload, index),
      }),
    );

    const stream = response.Body?.transformToWebStream();

    assert(stream);

    return Readable.fromWeb(stream);
  }

  static getPartS3Key(upload: Upload, index: number) {
    return `${upload.partPrefix}${index}`;
  }

  static async complete(id: string) {
    await db.upload.findUniqueOrThrow({
      where: { id },
    });

    const probeResult = await WorkerService.getInstance().request(
      "probeUpload",
      {
        uploadId: id,
      },
    );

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

    // List all objects with the prefix
    const listResponse = await storage.uploads.client.send(
      new ListObjectsV2Command({
        Bucket: storage.uploads.bucket,
        Prefix: upload.partPrefix,
      }),
    );

    // Delete all objects if any exist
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
  }

  static async delete(id: string) {
    await UploadService.deleteAllParts(id);
    await db.upload.delete({
      where: { id },
    });
  }
}
