import { Worker } from "bullmq";

import type { ProbeJob, ProbeResult } from "@app/services/probeQueue";
import logger from "@app/logger";
import { redis } from "@app/redis";
import { probe } from "@app/services/ffmpeg/probe";
import { PROBE_QUEUE_NAME } from "@app/services/probeQueue";

import { openUploadSource } from "./uploadSource";

export function startProbeWorker() {
  const worker = new Worker<ProbeJob, ProbeResult>(
    PROBE_QUEUE_NAME,
    async (job) => {
      const source = await openUploadSource(job.data.uploadId);
      try {
        // A failed read from the storage is not a problem of the file
        const result = await probe(source.url).catch((error: unknown) => {
          throw source.error ?? error;
        });
        if (source.error) throw source.error;
        return result;
      } finally {
        await source.close();
      }
    },
    {
      connection: redis.duplicate({ maxRetriesPerRequest: null }),
      // A probe is short and light, and an upload waits for it
      concurrency: 2,
    },
  );

  worker.on("error", (error) => {
    logger.error("Probe worker error:", error);
  });

  return worker;
}
