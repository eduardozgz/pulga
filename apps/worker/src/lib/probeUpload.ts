import type { UploadStream } from "@app/db";
import { FfmpegService } from "@app/services/ffmpeg";
import { UploadService } from "@app/services/upload";

export async function probeUpload({
  uploadId,
}: {
  uploadId: string;
}): Promise<UploadStream[]> {
  const firstPart = await UploadService.getPart(uploadId, 0);
  return await FfmpegService.probe(firstPart);
}
