#!/usr/bin/env node
import logger from "@app/logger";

import { cleanupOldUploads } from "./cleanup";
import { CHECK_INTERVAL_MS, RETENTION_PERIOD_MS } from "./config";
import { formatDuration } from "./utils/format";

async function main() {
  logger.info("Garbage collection service starting", {
    checkInterval: formatDuration(CHECK_INTERVAL_MS),
    retentionPeriod: formatDuration(RETENTION_PERIOD_MS),
  });

  // Run immediately on startup
  await cleanupOldUploads(RETENTION_PERIOD_MS);

  // Then run periodically
  setInterval(() => {
    void cleanupOldUploads(RETENTION_PERIOD_MS);
  }, CHECK_INTERVAL_MS);
}

main().catch((error) => {
  logger.error("Fatal error in garbage collection service", { error });
  process.exit(1);
});
