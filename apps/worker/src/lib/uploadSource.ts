import { UploadService } from "@app/services/upload";

import { serveParts } from "./partsServer";

/**
 * Give FFmpeg a seekable URL of the whole upload. Close it when FFmpeg ends.
 */
export async function openUploadSource(uploadId: string) {
  const parts = await UploadService.getPartSizes(uploadId);
  return serveParts(parts, (index, start, end) =>
    UploadService.getPart(uploadId, index, { start, end }),
  );
}
