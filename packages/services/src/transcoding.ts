import type { Readable } from "node:stream";
import type { z } from "zod/v4";
import { PutObjectCommand } from "@aws-sdk/client-s3";

import type { transcodingCancelPayloadSchema } from "@app/common/schemas/transcodings";
import { transcodingProgressSchema } from "@app/common/schemas/transcodings";
import { db } from "@app/db";
import { redis } from "@app/redis";

import { Buckets, s3 } from "./s3";
import { UploadService } from "./upload";
import { WorkerService } from "./worker";

export class TranscodingService {
  static TRANSCODING_CANCEL_CHANNEL = "movie:transcoding:cancel";

  static async checkNotFrozen(movieId: string): Promise<void> {
    const movie = await db.movie.findUnique({
      where: { id: movieId },
      select: { frozenTranscodings: true },
    });

    if (movie?.frozenTranscodings) {
      throw new Error(
        `Movie ${movieId} has frozen transcodings and cannot be modified`,
      );
    }
  }

  static async freeze(movieId: string) {
    const movie = await db.movie.update({
      where: { id: movieId },
      data: { frozenTranscodings: true },
    });

    await UploadService.deleteAllParts(movie.uploadId);
  }

  static async performTranscoding(movieId: string, transcodingId: string) {
    await this.checkNotFrozen(movieId);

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
  }

  static getProgressKey(movieId: string, transcodingId: string) {
    return `movie:${movieId}:transcoding:${transcodingId}:progress`;
  }

  static async updateProgress(
    movieId: string,
    transcodingId: string,
    progress: { percent: number; fps?: number; speed?: number },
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

  static async getProgress(
    movieId: string,
    transcodingId: string,
  ): Promise<{
    percent: number;
    fps?: number;
    speed?: number;
    updatedAt: string;
  } | null> {
    const key = this.getProgressKey(movieId, transcodingId);
    const data = await redis.get(key);
    if (!data) return null;

    const parsed = transcodingProgressSchema.parse(JSON.parse(data));
    return parsed;
  }

  static async saveSegment(
    movieId: string,
    transcodingId: string,
    filename: string,
    body: Readable,
  ) {
    await this.checkNotFrozen(movieId);

    await s3.send(
      new PutObjectCommand({
        Bucket: Buckets.HLS,
        Key: TranscodingService.getS3Key(movieId, transcodingId, filename),
        Body: body,
      }),
    );
  }

  static async markAsReady(movieId: string, transcodingId: string) {
    await this.checkNotFrozen(movieId);

    await db.movie.update({
      where: { id: movieId },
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
