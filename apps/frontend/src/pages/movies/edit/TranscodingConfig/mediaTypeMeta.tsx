import type { z } from "zod/v4";
import AudiotrackIcon from "@mui/icons-material/Audiotrack";
import MovieIcon from "@mui/icons-material/Movie";
import SubtitlesIcon from "@mui/icons-material/Subtitles";

import type { mediaTypeSchema } from "@app/common/schemas/mediaType";
import type { transcodingSchema } from "@app/common/schemas/transcodings";

type MediaType = z.infer<typeof mediaTypeSchema>;

export const mediaTypeMeta = {
  VIDEO: {
    labelKey: "page.movies.edit.transcoding.mediaType.video",
    color: "#6366f1",
    Icon: MovieIcon,
  },
  AUDIO: {
    labelKey: "page.movies.edit.transcoding.mediaType.audio",
    color: "#10b981",
    Icon: AudiotrackIcon,
  },
  SUBTITLES: {
    labelKey: "page.movies.edit.transcoding.mediaType.subtitles",
    color: "#f59e0b",
    Icon: SubtitlesIcon,
  },
} as const satisfies Record<
  MediaType,
  { labelKey: string; color: string; Icon: typeof MovieIcon }
>;

export type SettingsField = keyof z.infer<
  typeof transcodingSchema.object
>["settings"];

export const editableFieldsByType: Record<MediaType, SettingsField[]> = {
  VIDEO: ["codec", "bitrate", "width", "height", "hdrToSdr"],
  AUDIO: ["codec", "bitrate", "audioChannels", "audioNormalize"],
  SUBTITLES: ["codec"],
};

// Backend only emits h264/aac/webvtt today — other options would be silently
// ignored by the ffmpeg service. See packages/services/src/ffmpeg/params.ts.
export const codecOptionsByType: Record<MediaType, string[]> = {
  VIDEO: ["h264"],
  AUDIO: ["aac"],
  SUBTITLES: ["webvtt"],
};
