#!/usr/bin/env node
import logger from "@app/logger";

import { cleanupOldRooms } from "./cleanupOldRooms";
import { cleanupOldUploads } from "./cleanupOldUploads";
import {
  CHECK_INTERVAL_MS,
  ROOM_RETENTION_PERIOD_MS,
  UPLOAD_RETENTION_PERIOD_MS,
} from "./config";
import { formatDuration } from "./utils/format";

async function main() {
  logger.info("Garbage collection service starting", {
    checkInterval: formatDuration(CHECK_INTERVAL_MS),
    retentionPeriod: formatDuration(UPLOAD_RETENTION_PERIOD_MS),
  });

  // Run immediately on startup
  await cleanupOldUploads(UPLOAD_RETENTION_PERIOD_MS);
  await cleanupOldRooms(ROOM_RETENTION_PERIOD_MS);

  // Then run periodically
  setInterval(() => {
    void cleanupOldUploads(UPLOAD_RETENTION_PERIOD_MS);
    void cleanupOldRooms(ROOM_RETENTION_PERIOD_MS);
  }, CHECK_INTERVAL_MS);
}

main().catch((error) => {
  logger.error("Fatal error in garbage collection service", { error });
  process.exit(1);
});
