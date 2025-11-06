import assert from "node:assert";
import { PassThrough } from "node:stream";
import type { z } from "zod/v4";

import type { transcodingPerformPayloadSchema } from "@app/common/schemas/transcodings";
import { transcodingCancelPayloadSchema } from "@app/common/schemas/transcodings";
import logger from "@app/logger";
import { redis } from "@app/redis";
import { FfmpegService } from "@app/services/ffmpeg";
import { MovieService } from "@app/services/movie";
import { TranscodingService } from "@app/services/transcoding";
import { UploadService } from "@app/services/upload";

async function performTranscodingAsync({
  movieId,
  transcodingId,
}: z.infer<typeof transcodingPerformPayloadSchema>): Promise<void> {
  const movie = await MovieService.getMovie(movieId);
  const transcodings = await TranscodingService.get(movieId);

  const abortController = new AbortController();
  // Subscribe to cancellation channel
  const cancelSubClient = redis.duplicate();
  await cancelSubClient.connect();
  await cancelSubClient.subscribe(
    TranscodingService.TRANSCODING_CANCEL_CHANNEL,
  );

  cancelSubClient.on("message", (channel: string, message: string) => {
    if (channel !== TranscodingService.TRANSCODING_CANCEL_CHANNEL) return;

    try {
      const payload = transcodingCancelPayloadSchema.parse(JSON.parse(message));

      if (
        payload.movieId === movieId &&
        payload.transcodingId === transcodingId
      ) {
        abortController.abort("Transcoding cancelled by user");
      }
    } catch {
      // Invalid payload, ignore
    }
  });

  try {
    const transcoding = transcodings.find((t) => t.id === transcodingId);
    assert(transcoding);

    const upload = await UploadService.get(movie.uploadId);
    const uploadStream = upload.streams.find(
      (s) => s.index === transcoding.inputIndex,
    );
    assert(uploadStream);

    // Create a combined stream from all parts
    const combinedStream = new PassThrough();

    // Pipe all parts sequentially into the combined stream
    void (async () => {
      try {
        // Sort parts to ensure correct order
        const sortedParts = [...upload.uploadedParts].sort((a, b) => a - b);

        for (const partIndex of sortedParts) {
          const partStream = await UploadService.getPart(
            movie.uploadId,
            partIndex,
          );

          // Wait for this part to finish before moving to the next
          await new Promise<void>((resolve, reject) => {
            partStream.pipe(combinedStream, { end: false });
            partStream.on("end", resolve);
            partStream.on("error", reject);
          });
        }

        // All parts have been piped, end the combined stream
        combinedStream.end();
      } catch (error) {
        combinedStream.destroy(
          error instanceof Error ? error : new Error(String(error)),
        );
      }
    })();

    // Transcode the combined stream
    const generator = FfmpegService.transcode(
      combinedStream,
      uploadStream,
      upload.duration,
      transcoding.settings,
      abortController.signal,
      (progress) => {
        // Store progress in Redis periodically
        void TranscodingService.updateProgress(
          movieId,
          transcoding.id,
          progress,
        ).catch(() => {
          // Ignore errors updating progress
        });
      },
    );

    // Save each output segment to S3
    for await (const { filename, body } of generator) {
      // Check if aborted
      if (abortController.signal.aborted) {
        throw new Error("Transcoding cancelled");
      }

      await TranscodingService.saveSegment(
        movieId,
        transcoding.id,
        filename,
        body,
        abortController.signal,
      );
    }

    await TranscodingService.markAsReady(movieId, transcoding.id);
  } finally {
    await TranscodingService.clearProgress(movieId, transcodingId);
    // Cleanup: unsubscribe and disconnect
    await cancelSubClient.unsubscribe();
    cancelSubClient.disconnect();
  }
}

export async function performTranscoding({
  movieId,
  transcodingId,
}: z.infer<typeof transcodingPerformPayloadSchema>): Promise<void> {
  await TranscodingService.checkNotFrozen(movieId);
  void performTranscodingAsync({ movieId, transcodingId }).catch((error) => {
    logger.error(error);
  });
}
