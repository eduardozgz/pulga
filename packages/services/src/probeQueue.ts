import { Queue, QueueEvents } from "bullmq";

import type { UploadStream } from "@app/db";
import { KnownError, KnownErrorNames } from "@app/common/errors";
import logger from "@app/logger";
import { redis } from "@app/redis";

export interface ProbeJob {
  uploadId: string;
}

export interface ProbeResult {
  streams: UploadStream[];
  duration: number;
  bitrate: number | null;
}

export const PROBE_QUEUE_NAME = "probe";

// A probe takes a few seconds. A longer wait means that no worker runs.
const PROBE_WAIT_MS = 30_000;

let queue: Queue<ProbeJob, ProbeResult> | undefined;
let queueEvents: QueueEvents | undefined;

export async function requestProbe(uploadId: string): Promise<ProbeResult> {
  queue ??= new Queue<ProbeJob, ProbeResult>(PROBE_QUEUE_NAME, {
    connection: redis.duplicate(),
    defaultJobOptions: { removeOnComplete: true, removeOnFail: true },
  }).on("error", (error) => {
    logger.error("Probe queue error:", error);
  });
  queueEvents ??= new QueueEvents(PROBE_QUEUE_NAME, {
    connection: redis.duplicate({ maxRetriesPerRequest: null }),
  }).on("error", (error) => {
    logger.error("Probe queue events error:", error);
  });

  // The job is removed at its end, so its result arrives only as an event.
  // The events must be read before the job can end.
  await queueEvents.waitUntilReady();
  const job = await queue.add("probe", { uploadId }, { jobId: uploadId });
  try {
    return await job.waitUntilFinished(queueEvents, PROBE_WAIT_MS);
  } catch (error) {
    // A probe that no worker has taken must not run later. A running one
    // stays, and ends with no effect.
    await queue.remove(uploadId);
    // An error of the worker reaches this process as its message only
    const message = error instanceof Error ? error.message : undefined;
    const name = KnownErrorNames.find((known) => known === message);
    throw name ? new KnownError(name) : error;
  }
}
