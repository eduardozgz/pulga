import type { TranscodingSettings, UploadStream } from "@app/db";

import { probe } from "./probe";
import { transcode } from "./transcode";

export class FfmpegService {
  static probe(input: string) {
    return probe(input);
  }

  static transcode(
    input: string,
    uploadStream: UploadStream,
    duration: number,
    parameters: TranscodingSettings,
    signal?: AbortSignal,
    onProgress?: (progress: {
      percent: number;
      fps: number;
      speed: number;
      currentTime: number;
      totalDuration: number;
    }) => void,
  ) {
    return transcode(
      input,
      uploadStream,
      duration,
      parameters,
      signal,
      onProgress,
    );
  }
}
