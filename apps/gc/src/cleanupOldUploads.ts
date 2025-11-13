import baseLogger from "@app/logger";
import { UploadService } from "@app/services/upload";

export async function cleanupOldUploads(retentionPeriodMs: number) {
  const cutoffDate = new Date(Date.now() - retentionPeriodMs);

  const logger = baseLogger.child({
    component: "cleanupOldUploads",
  });

  try {
    logger.info("Starting garbage collection for old uploads", {
      cutoffDate: cutoffDate.toISOString(),
    });

    // Find abandoned uploads that haven't been updated before the cutoff date
    const oldUploads = await UploadService.getAbandoned(cutoffDate);

    logger.info(`Found ${oldUploads.length} old uploads to delete`);

    let successCount = 0;
    let errorCount = 0;

    // Delete each upload
    for (const upload of oldUploads) {
      try {
        logger.debug("Deleting upload", {
          id: upload.id,
          filename: upload.filename,
          updatedAt: upload.updatedAt,
          completed: upload.completed,
        });

        await UploadService.delete(upload.id);
        successCount++;

        logger.info("Successfully deleted upload", {
          id: upload.id,
          filename: upload.filename,
        });
      } catch (error) {
        errorCount++;
        logger.error("Failed to delete upload", {
          id: upload.id,
          filename: upload.filename,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    logger.info("Garbage collection completed", {
      total: oldUploads.length,
      success: successCount,
      errors: errorCount,
    });
  } catch (error) {
    logger.error("Error during garbage collection", {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
