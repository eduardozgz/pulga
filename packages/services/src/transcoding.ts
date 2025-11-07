import { deepStrictEqual } from "node:assert";
import type { Readable } from "node:stream";
import type { z } from "zod/v4";
import { PutObjectCommand } from "@aws-sdk/client-s3";

import type {
  transcodingCancelPayloadSchema,
  TranscodingUpdate,
} from "@app/common/schemas/transcodings";
import { transcodingProgressSchema } from "@app/common/schemas/transcodings";
import { db } from "@app/db";
import { redis } from "@app/redis";

import { Buckets, s3 } from "./s3";
import { UploadService } from "./upload";
import { WorkerService } from "./worker";

export class TranscodingService {
  static TRANSCODING_CANCEL_CHANNEL = "movie:transcoding:cancel";

  static async checkNotFrozen(movieId: string): Promise<void> {
    const movieTranscodings = await db.movieTranscodings.findFirst({
      where: { movieId },
      select: { frozen: true },
    });

    if (movieTranscodings?.frozen) {
      throw new Error(
        `Movie ${movieId} has frozen transcodings and cannot be modified`,
      );
    }
  }

  static async get(movieId: string) {
    const transcodings = await db.movieTranscodings.upsert({
      where: { movieId },
      create: { movieId, transcodings: [] },
      update: {},
    });
    return transcodings.transcodings;
  }

  static async update(movieId: string, transcodings: TranscodingUpdate[]) {
    // Fetch existing transcodings to preserve ready/readyAt status when settings haven't changed
    const existing = await TranscodingService.get(movieId);
    const existingMap = new Map(existing.map((t) => [t.id, t] as const));

    const transcodingsToCancel: string[] = [];

    // Normalize transcodings to match Prisma's composite type requirements
    // When replacing the entire array, all fields must be explicitly present
    const normalizedTranscodings = transcodings.map((incoming) => {
      const existingTranscoding = existingMap.get(incoming.id);

      // Normalize settings (all fields must be explicit for Prisma composite types)
      const normalizedSettings = {
        bitrate: incoming.settings.bitrate ?? null,
        width: incoming.settings.width ?? null,
        height: incoming.settings.height ?? null,
        codec: incoming.settings.codec ?? null,
        preset: incoming.settings.preset ?? null,
      };

      // Check if settings have changed using deep equality
      let settingsChanged = false;
      if (existingTranscoding) {
        try {
          deepStrictEqual(normalizedSettings, existingTranscoding.settings);
        } catch {
          settingsChanged = true;
        }
      }

      // If this is an existing transcoding with different settings, cancel the job and reset status
      if (existingTranscoding && settingsChanged && existingTranscoding.ready) {
        transcodingsToCancel.push(incoming.id);
      }

      return {
        ...incoming,
        settings: normalizedSettings,
        ready:
          existingTranscoding && !settingsChanged
            ? existingTranscoding.ready
            : false,
        readyAt:
          existingTranscoding && !settingsChanged
            ? existingTranscoding.readyAt
            : null,
      };
    });

    // Cancel jobs for transcodings whose settings changed
    await Promise.all(
      transcodingsToCancel.map((id) => this.cancelTranscoding(movieId, id)),
    );

    await db.movieTranscodings.upsert({
      where: { movieId },
      create: { movieId, transcodings: normalizedTranscodings },
      update: {
        transcodings: normalizedTranscodings,
      },
    });
  }

  static async delete(movieId: string) {
    await db.movieTranscodings.delete({
      where: { movieId },
    });
  }

  static async freeze(movieId: string) {
    const movieTranscodings = await db.movieTranscodings.update({
      where: { movieId },
      select: { movie: { select: { uploadId: true } } },
      data: { frozen: true },
    });

    await UploadService.deleteAllParts(movieTranscodings.movie.uploadId);
  }

  static async performTranscoding(movieId: string, transcodingId: string) {
    await this.checkNotFrozen(movieId);
    await this.cancelTranscoding(movieId, transcodingId);

    // Reset the ready status when re-performing a transcoding
    await db.movieTranscodings.update({
      where: { movieId },
      data: {
        transcodings: {
          updateMany: {
            where: { id: transcodingId },
            data: {
              ready: false,
              readyAt: null,
            },
          },
        },
      },
    });

    await WorkerService.getInstance().request("performTranscoding", {
      movieId,
      transcodingId: transcodingId,
    });
  }

  static async cancelTranscoding(movieId: string, transcodingId: string) {
    await redis.publish(
      this.TRANSCODING_CANCEL_CHANNEL,
      JSON.stringify({ movieId, transcodingId } satisfies z.infer<
        typeof transcodingCancelPayloadSchema
      >),
    );

    await this.clearProgress(movieId, transcodingId);
  }

  static getProgressKey(movieId: string, transcodingId: string) {
    return `movie:${movieId}:transcoding:${transcodingId}:progress`;
  }

  static async updateProgress(
    movieId: string,
    transcodingId: string,
    progress: {
      percent: number;
      fps?: number;
      speed?: number;
      currentTime?: number;
      totalDuration?: number;
    },
  ) {
    const key = this.getProgressKey(movieId, transcodingId);
    await redis.set(
      key,
      JSON.stringify({
        ...progress,
        updatedAt: new Date().toISOString(),
      } satisfies z.infer<typeof transcodingProgressSchema>),
      "EX",
      3600, // Expire after 1 hour
    );
  }

  static async getProgress(movieId: string, transcodingId: string) {
    const key = this.getProgressKey(movieId, transcodingId);
    const data = await redis.get(key);
    if (!data) return null;

    const parsed = transcodingProgressSchema.parse(JSON.parse(data));
    return parsed;
  }

  static async clearProgress(movieId: string, transcodingId: string) {
    await redis.del(this.getProgressKey(movieId, transcodingId));
  }

  static async saveSegment(
    movieId: string,
    transcodingId: string,
    filename: string,
    body: Readable,
    abortSignal?: AbortSignal,
  ) {
    await this.checkNotFrozen(movieId);

    // Determine content type based on file extension
    let contentType: string;
    if (filename.endsWith(".m3u8")) {
      contentType = "application/vnd.apple.mpegurl";
    } else if (filename.endsWith(".vtt")) {
      contentType = "text/vtt";
    } else {
      contentType = "video/MP2T";
    }

    await s3.send(
      new PutObjectCommand({
        Bucket: Buckets.HLS,
        Key: TranscodingService.getS3Key(movieId, transcodingId, filename),
        Body: body,
        ContentType: contentType,
      }),
      {
        abortSignal,
      },
    );
  }

  static async markAsReady(movieId: string, transcodingId: string) {
    await this.checkNotFrozen(movieId);

    await db.movieTranscodings.update({
      where: { movieId },
      data: {
        transcodings: {
          updateMany: {
            where: { id: transcodingId },
            data: {
              ready: true,
              readyAt: new Date(),
            },
          },
        },
      },
    });

    await this.clearProgress(movieId, transcodingId);
  }

  static getS3Key(movieId: string, transcodingId: string, filename: string) {
    return `${movieId}/${transcodingId}/${filename}`;
  }

  static generatePlaylist(
    _movieId: string,
    _transcodingsIds: string[],
  ): string {
    // TODO generate m3u8 master playlist for the movie with the given streams (from <Movie>.transcodings.filter(t => streamsIds.includes(t.id)))
    // if no streamsIds are provided, use all streams and setup adaptive bitrate streaming
    throw new Error("Not implemented");
  }
}
