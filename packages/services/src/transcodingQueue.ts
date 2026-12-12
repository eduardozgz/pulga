import { Queue } from "bullmq";
import { z } from "zod/v4";

import logger from "@app/logger";
import { redis } from "@app/redis";

export const transcodingJobSchema = z.object({
  movieId: z.string(),
  transcodingId: z.string(),
});

export type TranscodingJob = z.infer<typeof transcodingJobSchema>;

export const TRANSCODING_QUEUE_NAME = "transcoding";

export const TRANSCODING_LOCK_MS = 30_000;

export const TRANSCODING_CANCEL_CHANNEL = "movie:transcoding:cancel";

// BullMQ refuses ":" in a custom job id
export function getTranscodingJobId(movieId: string, transcodingId: string) {
  return `${movieId}-${transcodingId}`;
}

let queue: Queue<TranscodingJob> | undefined;

export function getTranscodingQueue() {
  queue ??= new Queue<TranscodingJob>(TRANSCODING_QUEUE_NAME, {
    connection: redis.duplicate(),
    // A job leaves the queue at its end, so that a new start can use its id
    defaultJobOptions: { removeOnComplete: true, removeOnFail: true },
  }).on("error", (error) => {
    logger.error("Transcoding queue error:", error);
  });
  return queue;
}
