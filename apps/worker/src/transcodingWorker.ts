import assert from "node:assert";
import { WaitingError, Worker } from "bullmq";

import type { TranscodingJob } from "@app/services/transcodingQueue";
import baseLogger from "@app/logger";
import { redis } from "@app/redis";
import { env } from "@app/services/env";
import { transcode } from "@app/services/ffmpeg/transcode";
import { MovieService } from "@app/services/movie";
import { TranscodingService } from "@app/services/transcoding";
import {
  getTranscodingJobId,
  TRANSCODING_CANCEL_CHANNEL,
  TRANSCODING_LOCK_MS,
  TRANSCODING_QUEUE_NAME,
  transcodingJobSchema,
} from "@app/services/transcodingQueue";
import { UploadService } from "@app/services/upload";

import type { PartsServer } from "./partsServer";
import { openUploadSource } from "./uploadSource";

const WORKER_CLOSING = "The worker is closing";

export async function startTranscodingWorker() {
  // Subscribed before the Worker exists, so that it takes no job that a
  // cancel cannot reach
  const cancelSubClient = redis.duplicate();
  await cancelSubClient.connect();
  await cancelSubClient.subscribe(TRANSCODING_CANCEL_CHANNEL);

  const worker: Worker<TranscodingJob> = new Worker<TranscodingJob>(
    TRANSCODING_QUEUE_NAME,
    // BullMQ gives the signal only to a processor with three parameters
    async (job, token, signal) => {
      assert(signal);
      const jobLogger = baseLogger.child(job.data);
      // A job taken while the worker closes goes back at once
      if (worker.closing === undefined) {
        try {
          return await runTranscoding(job.data, signal);
        } catch (error) {
          if (signal.reason !== WORKER_CLOSING) {
            if (signal.aborted) jobLogger.info("Transcoding cancelled");
            else jobLogger.error("Transcoding failed:", error);
            throw error;
          }
        }
      }
      // The next free worker starts the job at once. It does not count as
      // stalled.
      await job.moveToWait(token);
      jobLogger.info("Transcoding back in the queue: the worker is closing");
      throw new WaitingError();
    },
    {
      connection: redis.duplicate({ maxRetriesPerRequest: null }),
      concurrency: env.WORKER_MAX_JOBS_CONCURRENCY,
      // The job of a worker that died runs again on a live worker, within
      // about a minute. A job that stalls a second time fails, because it can
      // be what stops the worker.
      lockDuration: TRANSCODING_LOCK_MS,
      stalledInterval: 15_000,
      maxStalledCount: 1,
    },
  );
  // close() waits for the running jobs. Stopped with this reason, they go
  // back to the queue.
  worker.on("closing", () => worker.cancelAllJobs(WORKER_CLOSING));

  // Every worker gets each cancel. cancelJob() ignores a job that this worker
  // does not run.
  cancelSubClient.on("message", (_channel: string, message: string) => {
    try {
      const { movieId, transcodingId } = transcodingJobSchema.parse(
        JSON.parse(message),
      );
      worker.cancelJob(getTranscodingJobId(movieId, transcodingId));
    } catch {
      // Invalid payload, ignore
    }
  });

  worker.on("error", (error) => {
    baseLogger.error("Transcoding worker error:", error);
  });

  // A job whose lock is lost can run on another worker already
  worker.on("lockRenewalFailed", (jobIds) => {
    for (const jobId of jobIds) worker.cancelJob(jobId);
  });

  // A job that stalled too often fails without a run of runTranscoding
  worker.on("failed", (job, error) => {
    if (!job?.deferredFailure) return;
    baseLogger.child(job.data).error("Transcoding failed:", error);
    TranscodingService.markAsFailed(
      job.data.movieId,
      job.data.transcodingId,
      error.message,
    ).catch((markError: unknown) => {
      baseLogger.error("Failed to mark the transcoding as failed:", markError);
    });
  });

  return worker;
}

async function runTranscoding(
  { movieId, transcodingId }: TranscodingJob,
  signal: AbortSignal,
): Promise<void> {
  const logger = baseLogger.child({
    movieId,
    transcodingId,
    component: "runTranscoding",
  });

  await TranscodingService.checkNotFrozen(movieId);
  const movie = await MovieService.get(movieId);
  const transcodings = await TranscodingService.get(movieId);

  let source: PartsServer | null = null;
  // Progress writes run one after another. Before the job writes its end
  // state, it stops them and waits for the last one: a late write would show
  // the job as running again.
  let progressWrite: Promise<void> = Promise.resolve();
  let progressStopped = false;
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
    signal.throwIfAborted();

    logger.info(
      `Starting FFmpeg transcoding for movie ${movieId}, transcoding ${transcodingId}`,
    );
    const generator = transcode(
      source.url,
      uploadStream,
      upload.duration,
      transcoding.settings,
      signal,
      (progress) => {
        // FFmpeg writes a last progress after the cancel stops it
        if (progressStopped || signal.aborted) return;
        logger.info(
          `Transcoding progress: ${progress.percent.toFixed(2)}% (${progress.fps} fps, ${progress.speed}x speed)`,
        );
        progressWrite = progressWrite
          .then(() =>
            TranscodingService.updateProgress(
              movieId,
              transcoding.id,
              progress,
            ),
          )
          .catch((error: unknown) => {
            logger.warn("Failed to update progress in Redis:", error);
          });
      },
    );

    for await (const { filename, body } of generator) {
      if (signal.aborted) {
        throw new Error("Transcoding cancelled");
      }

      logger.info(`Saving segment: ${filename}`);
      await TranscodingService.saveSegment(
        movieId,
        transcoding.id,
        filename,
        body,
        signal,
      );
      logger.info(`Successfully saved segment: ${filename}`);
    }

    // FFmpeg can treat a failed read as the end of the input
    if (source.error) throw source.error;

    logger.info(`Transcoding complete!`);

    logger.info(`Marking transcoding as ready: ${transcodingId}`);
    progressStopped = true;
    await progressWrite;
    await TranscodingService.markAsReady(movieId, transcoding.id);
  } catch (error) {
    progressStopped = true;
    await progressWrite;
    if (!signal.aborted) {
      await TranscodingService.markAsFailed(
        movieId,
        transcodingId,
        error instanceof Error ? error.message : String(error),
      );
    } else if (signal.reason === WORKER_CLOSING) {
      // The job starts again from the beginning. A cancel removes the
      // progress itself, once the job has left the queue.
      await TranscodingService.clearProgress(movieId, transcodingId);
    }
    throw error;
  } finally {
    await source?.close();
  }
}
