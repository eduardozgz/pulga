import type { UploadStream } from "@app/db";
import { FfmpegService } from "@app/services/ffmpeg/index";

import { openUploadSource } from "./uploadSource";

export async function probeUpload({
  uploadId,
}: {
  uploadId: string;
}): Promise<{ streams: UploadStream[]; duration: number }> {
  const source = await openUploadSource(uploadId);
  try {
    // A failed read from the storage is not a problem of the file
    const result = await FfmpegService.probe(source.url).catch(
      (error: unknown) => {
        throw source.error ?? error;
      },
    );
    if (source.error) throw source.error;
    return result;
  } finally {
    await source.close();
  }
}
