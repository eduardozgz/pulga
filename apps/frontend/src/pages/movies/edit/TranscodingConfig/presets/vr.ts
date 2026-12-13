import ViewInArIcon from "@mui/icons-material/ViewInAr";

import type { Preset, Stream, Transcoding } from "./types";
import {
  audioLabel,
  capVideoBitrate,
  isVideoTrack,
  makeTranscoding,
  scaleToHeight,
  sourceBitrate,
  videoQualityLabel,
} from "./helpers";

const MAX_BITRATE = 10_000_000;

function videoVariant(
  stream: Stream,
  sourceBitrate: number | null,
): Transcoding | null {
  if (stream.width == null || stream.height == null) return null;

  const needsDownscale = stream.height > 1080;
  const dims = needsDownscale ? scaleToHeight(stream, 1080) : null;
  const outputHeight = dims?.height ?? stream.height;

  return makeTranscoding(stream, {
    name: videoQualityLabel(outputHeight, false),
    settings: {
      codec: "h264",
      width: dims?.width ?? null,
      height: dims?.height ?? null,
      bitrate: capVideoBitrate(MAX_BITRATE, sourceBitrate),
      hdrToSdr: stream.isHdr ? true : false,
    },
  });
}

function audioVariants(stream: Stream): Transcoding[] {
  return [
    makeTranscoding(stream, {
      name: audioLabel(2, false),
      settings: { codec: "aac", audioChannels: 2, audioNormalize: false },
    }),
    makeTranscoding(stream, {
      name: audioLabel(2, true),
      settings: { codec: "aac", audioChannels: 2, audioNormalize: true },
    }),
  ];
}

function subtitleVariant(stream: Stream): Transcoding {
  return makeTranscoding(stream, { settings: { codec: "webvtt" } });
}

export const vrPreset: Preset = {
  id: "vr",
  nameKey: "page.movies.edit.transcoding.presets.vr",
  Icon: ViewInArIcon,
  compute: (streams, fileBitrate) => [
    ...streams
      .filter(isVideoTrack)
      .map((stream) =>
        videoVariant(stream, sourceBitrate(stream, streams, fileBitrate)),
      )
      .filter((t): t is Transcoding => t !== null),
    ...streams.filter((s) => s.type === "AUDIO").flatMap(audioVariants),
    ...streams.filter((s) => s.type === "SUBTITLES").map(subtitleVariant),
  ],
};
