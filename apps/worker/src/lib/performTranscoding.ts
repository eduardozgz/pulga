import assert from "node:assert";
import type { z } from "zod/v4";

import type { transcodingPerformPayloadSchema } from "@app/common/schemas/transcodings";
import { transcodingCancelPayloadSchema } from "@app/common/schemas/transcodings";
import baseLogger from "@app/logger";
import { redis } from "@app/redis";
import { FfmpegService } from "@app/services/ffmpeg/index";
import { MovieService } from "@app/services/movie";
import { TranscodingService } from "@app/services/transcoding";
import { UploadService } from "@app/services/upload";

import type { PartsServer } from "./partsServer";
import { openUploadSource } from "./uploadSource";

async function performTranscodingAsync({
  movieId,
  transcodingId,
}: z.infer<typeof transcodingPerformPayloadSchema>): Promise<void> {
  const logger = baseLogger.child({
    movieId,
    transcodingId,
    component: "performTranscodingAsync",
  });

  const movie = await MovieService.get(movieId);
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

  let source: PartsServer | null = null;
  try {
    const transcoding = transcodings.find((t) => t.id === transcodingId);
    assert(transcoding);

    const upload = await UploadService.get(movie.uploadId);
    const uploadStream = upload.streams.find(
      (s) => s.index === transcoding.inputIndex,
    );
    assert(uploadStream);

    // FFmpeg reads the parts through a seekable URL
    source = await openUploadSource(movie.uploadId);

    logger.info(
      `Starting FFmpeg transcoding for movie ${movieId}, transcoding ${transcodingId}`,
    );
    const generator = FfmpegService.transcode(
      source.url,
      uploadStream,
      upload.duration,
      transcoding.settings,
      abortController.signal,
      (progress) => {
        logger.info(
          `Transcoding progress: ${progress.percent.toFixed(2)}% (${progress.fps} fps, ${progress.speed}x speed)`,
        );
        // Store progress in Redis periodically
        void TranscodingService.updateProgress(
          movieId,
          transcoding.id,
          progress,
        ).catch((error) => {
          logger.warn("Failed to update progress in Redis:", error);
        });
      },
    );

    // Save each output segment to S3
    try {
      for await (const { filename, body } of generator) {
        // Check if aborted
        if (abortController.signal.aborted) {
          throw new Error("Transcoding cancelled");
        }

        logger.info(`Saving segment: ${filename}`);

        try {
          await TranscodingService.saveSegment(
            movieId,
            transcoding.id,
            filename,
            body,
            abortController.signal,
          );
          logger.info(`Successfully saved segment: ${filename}`);
        } catch (error) {
          logger.error(`Failed to save segment (${filename}):`, error);
          throw error;
        }
      }

      // FFmpeg can treat a failed read as the end of the input
      if (source.error) throw source.error;

      logger.info(`Transcoding complete!`);
    } catch (error) {
      logger.error("Error during transcoding/upload loop:", error);
      throw error;
    }

    logger.info(`Marking transcoding as ready: ${transcodingId}`);
    await TranscodingService.markAsReady(movieId, transcoding.id);
  } catch (error) {
    if (!abortController.signal.aborted) {
      await TranscodingService.markAsFailed(
        movieId,
        transcodingId,
        error instanceof Error ? error.message : String(error),
      );
    }
    throw error;
  } finally {
    // Cleanup: unsubscribe and disconnect
    await source?.close();
    await cancelSubClient.unsubscribe();
    cancelSubClient.disconnect();
  }
}

export async function performTranscoding({
  movieId,
  transcodingId,
}: z.infer<typeof transcodingPerformPayloadSchema>): Promise<void> {
  await TranscodingService.checkNotFrozen(movieId);
  const logger = baseLogger.child({
    movieId,
    transcodingId,
    component: "performTranscoding",
  });
  void performTranscodingAsync({ movieId, transcodingId }).catch((error) => {
    logger.error(error);
  });
}
