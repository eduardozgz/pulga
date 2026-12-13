import type { TranscodingSettings, UploadStream } from "@app/db";
import {
  defaultAudioBitrate,
  OUTPUT_SIZE,
} from "@app/common/schemas/transcodings";
import {
  getUnsupportedReason,
  UNSUPPORTED_STREAM_MESSAGES,
} from "@app/common/unsupportedStream";
import { MediaType } from "@app/db";

import type { Encoder } from "./encoder";
import { MPEG_TS_MUX_DELAY_SECONDS, SEGMENT_SECONDS } from "./constants";
import { getEncoder } from "./encoder";

function getTranscodeParametersForVideo(
  transcodingSettings: TranscodingSettings,
  encoder: Encoder,
  hdrToSdr: boolean,
  interlaced: boolean,
  rotated: boolean,
): string[] {
  const parameters: string[] = [];

  parameters.push("-c:v", encoder.name);
  parameters.push(...encoder.getQualityParams(transcodingSettings.bitrate));
  parameters.push(...encoder.getProfileParams());
  // The encoders put a key frame every 250 frames (10.4 s at 24 fps), and
  // a segment can only start at a key frame
  parameters.push(
    "-force_key_frames",
    `expr:gte(t,n_forced*${SEGMENT_SECONDS})`,
  );

  // Build video filter chain
  const filters = encoder.buildVideoFilters({
    width: transcodingSettings.width,
    height: transcodingSettings.height,
    hdrToSdr,
    interlaced,
    rotated,
  });

  if (filters.length > 0) {
    parameters.push("-vf", filters.join(","));
  }

  if (encoder.pixFmt) {
    parameters.push("-pix_fmt", encoder.pixFmt);
  }

  return parameters;
}

function getTranscodeParametersForAudio(
  transcodingSettings: TranscodingSettings,
  sourceChannels: number | null,
): string[] {
  const parameters: string[] = [];

  // A source with an unknown channel count is taken as stereo
  const channels = transcodingSettings.audioChannels ?? sourceChannels ?? 2;

  parameters.push("-c:a", "aac");
  parameters.push(
    "-b:a",
    `${transcodingSettings.bitrate ?? defaultAudioBitrate(channels)}`,
  );

  // Audio channel configuration
  if (transcodingSettings.audioChannels !== null) {
    parameters.push("-ac", `${transcodingSettings.audioChannels}`);
  }

  // Audio normalization (loudnorm filter for EBU R128 standard)
  if (transcodingSettings.audioNormalize) {
    parameters.push("-af", "loudnorm=I=-16:TP=-1.5:LRA=11");
  }

  return parameters;
}

export function getTranscodeParameters(
  input: string,
  uploadStream: UploadStream,
  transcodingSettings: TranscodingSettings,
  tmpDir: string,
): string[] {
  const unsupported = getUnsupportedReason(uploadStream);
  if (unsupported) {
    throw new Error(UNSUPPORTED_STREAM_MESSAGES[unsupported]);
  }
  // The switch means something only for an HDR stream: on an SDR stream the
  // tone map fails ("no path between colorspaces")
  const hdrToSdr =
    (transcodingSettings.hdrToSdr ?? false) && uploadStream.isHdr === true;
  const asksSize = transcodingSettings.width && transcodingSettings.height;
  const width = asksSize ? transcodingSettings.width : uploadStream.width;
  const height = asksSize ? transcodingSettings.height : uploadStream.height;
  if (
    uploadStream.type === MediaType.VIDEO &&
    width &&
    height &&
    (width > OUTPUT_SIZE.max || height > OUTPUT_SIZE.max)
  ) {
    throw new Error(
      `The output would be ${width}x${height}. The largest size is ${OUTPUT_SIZE.max}x${OUTPUT_SIZE.max}: set a smaller size for this output.`,
    );
  }
  const encoder =
    uploadStream.type === MediaType.VIDEO
      ? getEncoder(hdrToSdr, width, height)
      : null;
  const rotated = (uploadStream.rotation ?? 0) !== 0;
  const interlaced = uploadStream.isInterlaced === true;

  const parameters = [
    // The level of each line lets transcode() find FFmpeg's error lines
    ...["-loglevel", "level+info"],
    ...(encoder?.getInputFlags({ rotated, interlaced }) ?? []),
    ...["-i", input],
    ...["-map", `0:${uploadStream.index}`],
    ...["-progress", "pipe:2"],
    ...["-stats_period", "1"],
  ];

  if (uploadStream.type === MediaType.VIDEO && encoder) {
    parameters.push(
      ...getTranscodeParametersForVideo(
        transcodingSettings,
        encoder,
        hdrToSdr,
        interlaced,
        rotated,
      ),
    );
  } else if (uploadStream.type === MediaType.AUDIO) {
    parameters.push(
      ...getTranscodeParametersForAudio(
        transcodingSettings,
        uploadStream.channels,
      ),
    );
  }

  // Output parameters
  if (uploadStream.type === MediaType.SUBTITLES) {
    parameters.push("-f", "webvtt");
    parameters.push(`${tmpDir}/subtitles.vtt`);
  } else {
    parameters.push("-muxdelay", String(MPEG_TS_MUX_DELAY_SECONDS));
    // By default the HLS muxer and its MPEG-TS segments move the timestamps
    // so that the first packet starts at 0. Each encoder delays its first
    // packet by another amount (B-frames, AAC priming), so the separate
    // outputs of one file would not line up.
    parameters.push("-avoid_negative_ts", "disabled");
    parameters.push("-f", "hls");
    parameters.push("-hls_segment_options", "avoid_negative_ts=disabled");
    parameters.push("-hls_time", String(SEGMENT_SECONDS));
    parameters.push("-hls_playlist_type", "vod");
    parameters.push("-hls_flags", "temp_file");
    parameters.push("-hls_segment_filename", `${tmpDir}/segment_%03d.ts`);

    const streamTypePrefix = uploadStream.type === MediaType.VIDEO ? "v" : "a";
    parameters.push("-var_stream_map", `${streamTypePrefix}:0`);
    parameters.push("-master_pl_name", "master.m3u8");
    parameters.push(`${tmpDir}/index.m3u8`);
  }

  return parameters;
}
