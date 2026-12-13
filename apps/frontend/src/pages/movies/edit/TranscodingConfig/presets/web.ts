import LanguageIcon from "@mui/icons-material/Language";

import type { Preset, Stream, Transcoding } from "./types";
import {
  audioLabel,
  capVideoBitrate,
  dedupAudioTranscodings,
  groupByLanguage,
  isVideoTrack,
  makeTranscoding,
  scaleToHeight,
  sourceBitrate,
  videoQualityLabel,
} from "./helpers";

const VIDEO_LADDER = [
  { minSourcePixels: 3840 * 1600, targetHeight: 2160, bitrate: 15_000_000 },
  { minSourcePixels: 1920 * 800, targetHeight: 1080, bitrate: 7_000_000 },
  { minSourcePixels: 0, targetHeight: 720, bitrate: 4_000_000 },
];

// The guides put two sizes of a ladder 1.5 to 2 times apart
const RUNG_STEP = 1.5;

function videoVariants(
  stream: Stream,
  sourceBitrate: number | null,
): Transcoding[] {
  if (stream.width == null || stream.height == null) return [];
  const sourcePixels = stream.width * stream.height;

  const dims = VIDEO_LADDER.filter(
    (level) => sourcePixels >= level.minSourcePixels,
  )
    .flatMap((level) => {
      const scaled = scaleToHeight(stream, level.targetHeight);
      return scaled ? [{ ...scaled, bitrate: level.bitrate }] : [];
    })
    .filter(
      (d, i, arr) =>
        i ===
        arr.findIndex((o) => o.width === d.width && o.height === d.height),
    )
    .map((d, i) => ({
      ...d,
      bitrate: capVideoBitrate(
        d.bitrate,
        sourceBitrate === null ? null : sourceBitrate / RUNG_STEP ** i,
      ),
    }));

  const baseVariants = dims.map((d) =>
    makeTranscoding(stream, {
      name: videoQualityLabel(d.height, false),
      settings: {
        codec: "h264",
        width: d.width,
        height: d.height,
        bitrate: d.bitrate,
        hdrToSdr: stream.isHdr ? true : false,
      },
    }),
  );

  if (!stream.isHdr) return baseVariants;

  const hdrVariants = dims.map((d) =>
    makeTranscoding(stream, {
      name: videoQualityLabel(d.height, true),
      settings: {
        codec: "h264",
        width: d.width,
        height: d.height,
        bitrate: d.bitrate,
        hdrToSdr: false,
      },
    }),
  );

  return [...baseVariants, ...hdrVariants];
}

function audioVariants(streams: Stream[]): Transcoding[] {
  const all: Transcoding[] = [];

  for (const [, langStreams] of groupByLanguage(streams)) {
    const hasStereo = langStreams.some((s) => s.channels === 2);

    for (const stream of langStreams) {
      const channels = stream.channels ?? 0;

      all.push(
        makeTranscoding(stream, {
          name: audioLabel(channels, false),
          settings: {
            codec: "aac",
            audioChannels: channels,
            audioNormalize: false,
          },
        }),
        makeTranscoding(stream, {
          name: audioLabel(channels, true),
          settings: {
            codec: "aac",
            audioChannels: channels,
            audioNormalize: true,
          },
        }),
      );

      if (!hasStereo && channels > 2) {
        all.push(
          makeTranscoding(stream, {
            name: audioLabel(2, false),
            settings: { codec: "aac", audioChannels: 2, audioNormalize: false },
          }),
          makeTranscoding(stream, {
            name: audioLabel(2, true),
            settings: { codec: "aac", audioChannels: 2, audioNormalize: true },
          }),
        );
      }
    }
  }

  return dedupAudioTranscodings(all, streams);
}

function subtitleVariants(streams: Stream[]): Transcoding[] {
  return streams.map((stream) =>
    makeTranscoding(stream, { settings: { codec: "webvtt" } }),
  );
}

export const webPreset: Preset = {
  id: "web",
  nameKey: "page.movies.edit.transcoding.presets.web",
  Icon: LanguageIcon,
  compute: (streams, fileBitrate) => [
    ...streams
      .filter(isVideoTrack)
      .flatMap((stream) =>
        videoVariants(stream, sourceBitrate(stream, streams, fileBitrate)),
      ),
    ...audioVariants(streams.filter((s) => s.type === "AUDIO")),
    ...subtitleVariants(streams.filter((s) => s.type === "SUBTITLES")),
  ],
};
