import type { Readable } from "node:stream";

import type { TranscodingSettings, UploadStream } from "@app/db";

import { probe } from "./probe";
import { transcode } from "./transcode";

export class FfmpegService {
  static probe(data: Readable) {
    return probe(data);
  }

  static transcode(
    data: Readable,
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
      data,
      uploadStream,
      duration,
      parameters,
      signal,
      onProgress,
    );
  }
}
