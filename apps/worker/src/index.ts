#!/usr/bin/env node
import logger from "@app/logger";
import { detectEncoder } from "@app/services/ffmpeg/encoder/index";

import { startProbeWorker } from "./probeWorker";
import { startTranscodingWorker } from "./transcodingWorker";

detectEncoder();
const probeWorker = startProbeWorker();
const transcodingWorker = await startTranscodingWorker();

let closing = false;
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => {
    // A second signal does not wait for the running jobs
    if (closing) process.exit(1);
    closing = true;
    logger.info(`${signal} received, closing the worker`);
    // A running probe is short: close() lets it end
    Promise.all([transcodingWorker.close(), probeWorker.close()])
      // The Redis clients would keep the process alive
      .then(() => process.exit(0))
      .catch((error: unknown) => {
        logger.error("Failed to close the worker:", error);
        process.exit(1);
      });
  });
}
