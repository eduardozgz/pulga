import { spawn } from "node:child_process";
import type { Readable } from "node:stream";
import { z } from "zod/v4";

import type { UploadStream } from "@app/db";
import { MediaType } from "@app/db";

const ffprobeOutputSchema = z
  .object({
    streams: z.array(z.record(z.string(), z.unknown())).optional().nullable(),
  })
  .nullable();

export class FfmpegService {
  static async probe(data: Readable): Promise<UploadStream[]> {
    const proc = spawn("ffprobe", [
      "-v",
      "quiet",
      "-print_format",
      "json",
      "-show_streams",
      "-i",
      "pipe:",
    ]);

    data.pipe(proc.stdin).on("error", (err) => {
      // ffprobe closed early; ignore
      if ("code" in err && err.code !== "EPIPE") throw err;
    });

    const array = await proc.stdout.toArray();
    const output = JSON.parse(array.join(""));
    const parsed = ffprobeOutputSchema.parse(output);

    const streams = parsed?.streams ?? [];

    return streams
      .map((s): UploadStream | null => {
        const index = typeof s.index === "number" ? s.index : null;
        const codecType =
          typeof s.codec_type === "string" ? s.codec_type : null;
        if (index === null || codecType === null) return null;

        if (codecType === "video") return { index, type: MediaType.VIDEO };
        if (codecType === "audio") return { index, type: MediaType.AUDIO };
        if (codecType === "subtitle")
          return { index, type: MediaType.SUBTITLES };

        return null;
      })
      .filter((x): x is UploadStream => x !== null);
  }
}
