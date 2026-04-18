import assert from "node:assert";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import { PassThrough } from "node:stream";
import { pipeline as pipelinePromise } from "node:stream/promises";
import type { z } from "zod/v4";

import type { transcodingPerformPayloadSchema } from "@app/common/schemas/transcodings";
import { transcodingCancelPayloadSchema } from "@app/common/schemas/transcodings";
import baseLogger from "@app/logger";
import { redis } from "@app/redis";
import { FfmpegService } from "@app/services/ffmpeg/index";
import { MovieService } from "@app/services/movie";
import { TranscodingService } from "@app/services/transcoding";
import { UploadService } from "@app/services/upload";

async function performTranscodingAsync({
  movieId,
  transcodingId,
}: z.infer<typeof transcodingPerformPayloadSchema>): Promise<void> {
  const logger = baseLogger.child({
    movieId,
    transcodingId,
    component: "performTranscodingAsync",
  });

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

    // Download parts on-demand with prefetching to avoid S3 timeout issues
    // SeaweedFS closes idle connections, so we download parts and prefetch the next one
    const sortedParts = [...upload.uploadedParts].sort((a, b) => a - b);
    const tmpDir = `${os.tmpdir()}/pulga-parts-${movie.uploadId}-${crypto.randomUUID()}`;
    await fsp.mkdir(tmpDir, { recursive: true });

    logger.info(`Downloading ${sortedParts.length} parts to: ${tmpDir}`);

    // Create a PassThrough stream that will be fed by parts as they're downloaded
    const combinedStream = new PassThrough();

    // Download and pipe parts with prefetching in the background
    void (async () => {
      try {
        // Helper function to download a part
        const downloadPart = async (partIndex: number): Promise<string> => {
          const partFile = `${tmpDir}/part_${partIndex}.tmp`;
          logger.info(`Downloading part ${partIndex}/${sortedParts.length}`);

          const partStream = await UploadService.getPart(
            movie.uploadId,
            partIndex,
          );
          const writeStream = fs.createWriteStream(partFile);

          await pipelinePromise(partStream, writeStream);

          logger.info(
            `Part ${partIndex} downloaded (${fs.statSync(partFile).size} bytes)`,
          );
          return partFile;
        };

        // Download first part
        assert(sortedParts[0] !== undefined);
        let currentPartFile = await downloadPart(sortedParts[0]);

        for (let i = 0; i < sortedParts.length; i++) {
          const partIndex = sortedParts[i];
          const nextPartIndex = sortedParts[i + 1];

          let nextPartPromise: Promise<string> | null = null;
          if (nextPartIndex !== undefined) {
            nextPartPromise = downloadPart(nextPartIndex);
          }

          // Stream current part to FFmpeg
          logger.info(`Streaming part ${partIndex} to FFmpeg`);
          const readStream = fs.createReadStream(currentPartFile);

          // Keep combinedStream open by passing { end: false }
          await pipelinePromise(readStream, combinedStream, { end: false });

          logger.info(`Part ${partIndex} consumed by FFmpeg`);

          // Delete this part file after it's been consumed
          await fsp.unlink(currentPartFile).catch((err) => {
            logger.warn(`Failed to delete part ${partIndex}:`, err);
          });

          // Wait for next part to finish downloading (if it was prefetched)
          if (nextPartPromise) {
            currentPartFile = await nextPartPromise;
          }
        }

        logger.info("All parts downloaded and piped, ending stream");
        combinedStream.end();

        // Clean up temp directory
        await fsp.rmdir(tmpDir).catch((err) => {
          logger.warn("Failed to delete temp directory:", err);
        });
      } catch (error) {
        logger.error("Error in part download pipeline:", error);
        combinedStream.destroy(
          error instanceof Error ? error : new Error(String(error)),
        );
        // Clean up on error
        await fsp.rm(tmpDir, { recursive: true, force: true }).catch(() => {
          // Ignore cleanup errors
        });
      }
    })();

    // Transcode the combined stream
    logger.info(
      `Starting FFmpeg transcoding for movie ${movieId}, transcoding ${transcodingId}`,
    );
    const generator = FfmpegService.transcode(
      combinedStream,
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
