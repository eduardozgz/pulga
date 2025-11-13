import baseLogger from "@app/logger";
import { RoomService } from "@app/services/room";

export async function cleanupOldRooms(retentionPeriodMs: number) {
  const cutoffDate = new Date(Date.now() - retentionPeriodMs);

  const logger = baseLogger.child({
    component: "cleanupOldRooms",
  });

  try {
    logger.info("Starting garbage collection for old rooms", {
      cutoffDate: cutoffDate.toISOString(),
    });

    // Find old rooms that haven't been updated before the cutoff date
    const oldRooms = await RoomService.getAbandoned(cutoffDate);

    logger.info(`Found ${oldRooms.length} old rooms to delete`);

    let successCount = 0;
    let errorCount = 0;

    // Delete each room
    for (const roomId of oldRooms) {
      try {
        logger.debug("Deleting room", {
          id: roomId,
        });

        await RoomService.deleteRoom(roomId);
        successCount++;

        logger.info("Successfully deleted room", {
          id: roomId,
        });
      } catch (error) {
        errorCount++;
        logger.error("Failed to delete room", {
          id: roomId,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    logger.info("Garbage collection completed", {
      total: oldRooms.length,
      success: successCount,
      errors: errorCount,
    });
  } catch (error) {
    logger.error("Error during garbage collection", {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
