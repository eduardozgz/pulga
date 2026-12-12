import { spawn } from "node:child_process";
import { z } from "zod/v4";

import type { UploadStream } from "@app/db";
import { KnownError } from "@app/common/errors";
import { MediaType } from "@app/db";
import logger from "@app/logger";

import { TEXT_SUBTITLE_CODECS } from "./constants";

const ffprobeOutputSchema = z.object({
  streams: z.array(
    z.object({
      index: z.number(),
      codec_type: z.string(),
      codec_name: z.string().optional(),
      bit_rate: z.coerce.number().optional(),
      width: z.number().optional(),
      height: z.number().optional(),
      channels: z.number().optional(),
      color_space: z.string().optional(),
      color_transfer: z.string().optional(),
      color_primaries: z.string().optional(),
      field_order: z.string().optional(),
      side_data_list: z
        .array(
          z.object({
            rotation: z.number().optional(),
            dv_profile: z.number().optional(),
            dv_bl_signal_compatibility_id: z.number().optional(),
          }),
        )
        .optional(),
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

export async function probe(input: string): Promise<{
  streams: UploadStream[];
  duration: number;
}> {
  const proc = spawn(
    "ffprobe",
    [
      ...["-v", "error"],
      ...["-print_format", "json"],
      ...["-show_streams"],
      ...["-show_format"],
      ...["-i", input],
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );

  const exit = new Promise<{
    code: number | null;
    signal: NodeJS.Signals | null;
  }>((resolve, reject) => {
    proc.once("error", reject);
    proc.once("close", (code, signal) => {
      resolve({ code, signal });
    });
  });
  const [stdout, stderr, { code, signal }] = await Promise.all([
    proc.stdout.toArray(),
    proc.stderr.toArray(),
    exit,
  ]);

  // A stopped ffprobe says nothing about the file, which must not be deleted
  if (signal) throw new Error(`ffprobe was stopped by ${signal}`);

  let output: unknown = null;
  try {
    output = JSON.parse(Buffer.concat(stdout).toString());
  } catch {
    // Handled below, as a file that ffprobe cannot read
  }
  const result = ffprobeOutputSchema.safeParse(output);
  if (code !== 0 || !result.success) {
    logger.warn(
      `ffprobe cannot read the file: ${Buffer.concat(stderr).toString().trim()}`,
    );
    throw new KnownError("INVALID_MEDIA_FILE");
  }
  const parsed = result.data;

  // Dolby Vision without a base layer that other players can show (profile
  // 5) comes out with wrong colours, green. Profiles 7 and 8 have an HDR10,
  // HLG or SDR base layer, which works.
  const dolbyVisionOnly = parsed.streams.some(
    (s) =>
      s.codec_type === "video" &&
      s.side_data_list?.some(
        (data) => data.dv_bl_signal_compatibility_id === 0,
      ),
  );
  if (dolbyVisionOnly) {
    throw new KnownError("UNSUPPORTED_DOLBY_VISION");
  }

  const streams = parsed.streams
    .map((s): UploadStream | null => {
      const index = s.index;
      const codecType = s.codec_type;
      const codecName = s.codec_name;
      const language = s.tags.language;
      const bitrate = s.bit_rate ?? null;
      // A phone stores a portrait video sideways, with a rotation to show it
      // upright. FFmpeg turns the frames when it transcodes, so the size that
      // counts is the one on the screen.
      const rotation =
        s.side_data_list?.find((data) => data.rotation !== undefined)
          ?.rotation ?? 0;
      const sideways = Math.abs(rotation) % 180 === 90;
      const width = (sideways ? s.height : s.width) ?? null;
      const height = (sideways ? s.width : s.height) ?? null;
      const channels = s.channels ?? null;
      // The other values are progressive and unknown
      const isInterlaced = ["tt", "bb", "tb", "bt"].includes(
        s.field_order ?? "",
      );

      // Data streams, such as timecode tracks, have no codec name
      if (!codecName) {
        logger.info(`Skipping stream ${index} with no codec name`);
        return null;
      }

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
          rotation,
          isInterlaced,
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
          rotation: null,
          isInterlaced: null,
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
          rotation: null,
          isInterlaced: null,
        };
      }

      logger.warn(`Unknown codec type: ${codecType} for stream ${index}`);
      return null;
    })
    .filter((x): x is UploadStream => x !== null);

  if (
    !streams.some(
      (s) => s.type === MediaType.VIDEO || s.type === MediaType.AUDIO,
    )
  ) {
    throw new KnownError("INVALID_MEDIA_FILE");
  }

  return {
    streams,
    duration: parsed.format.duration,
  };
}
