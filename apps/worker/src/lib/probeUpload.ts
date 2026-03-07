import type { UploadStream } from "@app/db";
import { FfmpegService } from "@app/services/ffmpeg/index";
import { UploadService } from "@app/services/upload";

export async function probeUpload({
  uploadId,
}: {
  uploadId: string;
}): Promise<{ streams: UploadStream[]; duration: number }> {
  const firstPart = await UploadService.getPart(uploadId, 0);
  return await FfmpegService.probe(firstPart);
}
