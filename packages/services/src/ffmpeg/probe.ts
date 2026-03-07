import { spawn } from "node:child_process";
import type { Readable } from "node:stream";
import { z } from "zod/v4";

import type { UploadStream } from "@app/db";
import { MediaType } from "@app/db";
import logger from "@app/logger";

import { TEXT_SUBTITLE_CODECS } from "./constants";

const ffprobeOutputSchema = z.object({
  streams: z.array(
    z.object({
      index: z.number(),
      codec_type: z.string(),
      codec_name: z.string(),
      bit_rate: z.coerce.number().optional(),
      width: z.number().optional(),
      height: z.number().optional(),
      channels: z.number().optional(),
      color_space: z.string().optional(),
      color_transfer: z.string().optional(),
      color_primaries: z.string().optional(),
      tags: z
        .object({
          language: z.string().default("eng"),
          title: z.string().optional(),
        })
        .default({ language: "eng" }),
    }),
  ),
  format: z.object({
    duration: z.coerce.number(),
  }),
});

export async function probe(data: Readable): Promise<{
  streams: UploadStream[];
  duration: number;
}> {
  const proc = spawn("ffprobe", [
    ...["-v", "quiet"],
    ...["-print_format", "json"],
    ...["-show_streams"],
    ...["-show_format"],
    ...["-i", "pipe:"],
  ]);

  data.pipe(proc.stdin).on("error", (err) => {
    // ffprobe closed early; ignore
    if ("code" in err && err.code !== "EPIPE") throw err;
  });

  const array = await proc.stdout.toArray();
  const output = JSON.parse(array.join(""));
  const parsed = ffprobeOutputSchema.parse(output);

  const streams = parsed.streams
    .map((s): UploadStream | null => {
      const index = s.index;
      const codecType = s.codec_type;
      const codecName = s.codec_name;
      const language = s.tags.language;
      const bitrate = s.bit_rate ?? null;
      const width = s.width ?? null;
      const height = s.height ?? null;
      const channels = s.channels ?? null;

      // Detect HDR based on color transfer and primaries
      // HDR indicators: bt2020/smpte2084 (HDR10), arib-std-b67 (HLG)
      const isHdr =
        s.color_transfer === "smpte2084" || // HDR10
        s.color_transfer === "arib-std-b67" || // HLG
        s.color_primaries === "bt2020"; // Wide color gamut

      if (codecType === "video")
        return {
          index,
          type: MediaType.VIDEO,
          language,
          name:
            s.tags.title ??
            [`Video track #${index}`, codecName, isHdr && "HDR"]
              .filter(Boolean)
              .join(", "),
          codec: codecName,
          bitrate,
          width,
          height,
          isHdr,
          channels: null,
        };
      if (codecType === "audio")
        return {
          index,
          type: MediaType.AUDIO,
          language,
          name:
            s.tags.title ??
            [
              `Audio track #${index}`,
              language,
              codecName,
              channels && `${channels}ch`,
            ]
              .filter(Boolean)
              .join(", "),
          codec: codecName,
          bitrate,
          width: null,
          height: null,
          isHdr: null,
          channels,
        };
      if (codecType === "subtitle") {
        if (!codecName || !TEXT_SUBTITLE_CODECS.has(codecName)) {
          logger.info(
            `Skipping bitmap subtitle codec '${codecName}' for stream ${index}`,
          );
          return null;
        }
        return {
          index,
          type: MediaType.SUBTITLES,
          language,
          name:
            s.tags.title ??
            [`Subtitle track #${index}`, language, codecName]
              .filter(Boolean)
              .join(", "),
          codec: codecName,
          bitrate: null,
          width: null,
          height: null,
          isHdr: null,
          channels: null,
        };
      }

      logger.warn(`Unknown codec type: ${codecType} for stream ${index}`);
      return null;
    })
    .filter((x): x is UploadStream => x !== null);

  return {
    streams,
    duration: parsed.format.duration,
  };
}
