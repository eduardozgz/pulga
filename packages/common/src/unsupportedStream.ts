import type { z } from "zod/v4";

import type { mediaTypeSchema } from "./schemas/mediaType";

// Subtitle codecs that hold text. The others hold pictures (PGS, DVD), or a
// format that cannot be converted to WebVTT.
const TEXT_SUBTITLE_CODECS = new Set([
  "subrip", // SRT
  "ass", // ASS/SSA
  "ssa", // SSA
  "webvtt", // WebVTT
  "mov_text", // MP4 text
  "text", // Generic text
  "srt", // SRT alternative name
  "microdvd", // MicroDVD
  "subviewer", // SubViewer
  "subviewer1", // SubViewer 1.0
]);

// What a failed job says for each reason
export const UNSUPPORTED_STREAM_MESSAGES = {
  DOLBY_VISION_ONLY:
    "This video is Dolby Vision profile 5. Its colours cannot be converted yet, so they would come out wrong. The other streams of this upload can be transcoded.",
  SUBTITLE_FORMAT:
    "These subtitles are pictures, or in a format that cannot be converted yet. Only text subtitles can be converted. The other streams of this upload can be transcoded.",
};

export type UnsupportedStreamReason = keyof typeof UNSUPPORTED_STREAM_MESSAGES;

/**
 * Why a stream cannot be transcoded yet, or null when it can. The answer
 * comes from what the probe stored about the stream, and is never stored
 * itself: when a rule is removed, the streams of old uploads work at once.
 */
export function getUnsupportedReason(stream: {
  type: z.infer<typeof mediaTypeSchema>;
  codec: string;
  isDolbyVisionOnly?: boolean | null;
}): UnsupportedStreamReason | null {
  if (stream.type === "VIDEO" && stream.isDolbyVisionOnly) {
    return "DOLBY_VISION_ONLY";
  }
  if (stream.type === "SUBTITLES" && !TEXT_SUBTITLE_CODECS.has(stream.codec)) {
    return "SUBTITLE_FORMAT";
  }
  return null;
}
