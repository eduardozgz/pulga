import { BITRATE, OUTPUT_SIZE } from "@app/common/schemas/transcodings";

import type { Stream, Transcoding } from "./types";

export const videoQualityLabel = (height: number, isHdr: boolean) => {
  const tier =
    height <= 480
      ? "SD"
      : height <= 720
        ? "HD"
        : height <= 1080
          ? "FullHD"
          : height <= 1440
            ? "2K"
            : height <= 2160
              ? "4K"
              : height <= 2880
                ? "5K"
                : height <= 3240
                  ? "6K"
                  : "8K";
  return isHdr ? `${tier} HDR` : tier;
};

const audioChannelsLabel = (channels: number) => {
  if (channels === 1) return "Mono";
  if (channels === 2) return "Stereo";
  if (channels === 6) return "5.1";
  if (channels === 8) return "7.1";
  return `${channels} channels`;
};

export const audioLabel = (channels: number, normalize: boolean) =>
  normalize
    ? `${audioChannelsLabel(channels)}, Normalized`
    : audioChannelsLabel(channels);

// The probe stores a cover picture of the file as a VIDEO stream with an
// image codec. It is one picture, not a video to transcode.
const PICTURE_CODECS = new Set(["mjpeg", "png", "bmp", "gif", "webp"]);

export const isVideoTrack = (stream: Stream) =>
  stream.type === "VIDEO" && !PICTURE_CODECS.has(stream.codec);

export const EMPTY_SETTINGS = {
  bitrate: null,
  width: null,
  height: null,
  hdrToSdr: null,
  audioChannels: null,
  audioNormalize: null,
} as const;

export function makeTranscoding(
  stream: Stream,
  overrides: {
    name?: string;
    settings: Partial<Transcoding["settings"]> & { codec: string };
  },
): Transcoding {
  return {
    id: crypto.randomUUID(),
    name: overrides.name ?? stream.name,
    inputIndex: stream.index,
    type: stream.type,
    language: stream.language,
    ready: false,
    readyAt: null,
    settings: { ...EMPTY_SETTINGS, ...overrides.settings },
  };
}

export function scaleToHeight(
  stream: Stream,
  targetHeight: number,
): { width: number; height: number } | null {
  if (stream.width == null || stream.height == null) return null;
  const aspectRatio = stream.width / stream.height;
  // A wide source reaches the largest width before the target height
  const height = Math.min(
    targetHeight,
    stream.height,
    OUTPUT_SIZE.max / aspectRatio,
  );
  const width = Math.round(height * aspectRatio);
  return { width: width & ~1, height: Math.round(height) & ~1 };
}

// Most MKV files give no bitrate for their streams, only for the file
export function sourceBitrate(
  stream: Stream,
  streams: Stream[],
  fileBitrate: number | null,
) {
  if (stream.bitrate !== null) return stream.bitrate;
  if (fileBitrate === null) return null;

  const otherStreams = streams
    .filter((s) => s !== stream)
    .reduce((sum, s) => sum + (s.bitrate ?? 0), 0);
  return fileBitrate > otherStreams ? fileBitrate - otherStreams : null;
}

// Measured: above 1.5 times its source, a copy gains almost nothing
const SOURCE_BITRATE_HEADROOM = 1.5;

export function capVideoBitrate(bitrate: number, sourceBitrate: number | null) {
  if (sourceBitrate === null) return bitrate;

  const capped = Math.min(bitrate, sourceBitrate * SOURCE_BITRATE_HEADROOM);
  return Math.max(BITRATE.VIDEO.min, Math.round(capped / 100_000) * 100_000);
}

export function groupByLanguage(streams: Stream[]) {
  const groups = new Map<string, Stream[]>();
  for (const stream of streams) {
    const list = groups.get(stream.language) ?? [];
    list.push(stream);
    groups.set(stream.language, list);
  }
  return groups;
}

export function dedupAudioTranscodings(
  transcodings: Transcoding[],
  streams: Stream[],
): Transcoding[] {
  const seen = new Set<string>();
  return transcodings.filter((t) => {
    const source = streams.find((s) => s.index === t.inputIndex);
    if (!source) return false;
    const key = [
      source.language,
      t.settings.audioChannels ?? source.channels,
      t.settings.codec,
      t.settings.audioNormalize ?? false,
    ].join("-");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
