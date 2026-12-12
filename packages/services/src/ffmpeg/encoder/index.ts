import { execFileSync } from "node:child_process";

import logger from "@app/logger";

import { env } from "../../../env";
import { NVENCEncoder } from "./NVENC";
import { SoftwareEncoder } from "./Software";
import { VAAPIEncoder } from "./VAAPI";
import { VideoToolBoxEncoder } from "./VideoToolBox";

export interface BuildVideoFiltersOptions {
  width: number | null;
  height: number | null;
  hdrToSdr: boolean;
  interlaced: boolean;
  rotated: boolean;
}

export interface Encoder {
  name: string;
  getInputFlags(stream: { rotated: boolean; interlaced: boolean }): string[];
  scaleFilterName: string;
  tonemapFilterName: string | null;
  combinedScaleTonemap: boolean;
  pixFmt: string | null;

  buildVideoFilters(options: BuildVideoFiltersOptions): string[];
  getQualityParams(bitrate: number | null): string[];
  getProfileParams(): string[];
}

const SOFTWARE_ENCODER: Encoder = new SoftwareEncoder();
const HW_ENCODERS: Encoder[] = [
  new VideoToolBoxEncoder(),
  new NVENCEncoder(),
  new VAAPIEncoder(),
];

interface HwAccelState {
  selectedEncoder: Encoder;
  hasHwTonemap: boolean;
}

let cachedState: HwAccelState | null = null;

// Arguments for a short test encode of each hardware encoder. The test uses
// the same device and the same scale filter as a real transcoding.
const HW_ENCODER_TESTS: Record<string, { init: string[]; filter: string }> = {
  h264_videotoolbox: { init: [], filter: "format=nv12" },
  h264_nvenc: {
    init: [],
    filter: "format=nv12,hwupload_cuda,scale_cuda=w=320:h=180",
  },
  h264_vaapi: {
    init: ["-vaapi_device", "/dev/dri/renderD128"],
    filter: "format=nv12,hwupload,scale_vaapi=w=320:h=180",
  },
};

/**
 * Encode two frames with the encoder. The list of encoders of ffmpeg shows
 * what the build supports, not what the hardware of this machine supports.
 */
function encoderWorks(encoder: Encoder): boolean {
  const test = HW_ENCODER_TESTS[encoder.name];
  if (!test) return false;

  try {
    execFileSync(
      "ffmpeg",
      [
        ...["-hide_banner", "-loglevel", "error"],
        ...test.init,
        ...["-f", "lavfi", "-i", "color=c=black:s=640x360:r=5"],
        ...["-frames:v", "2"],
        ...["-vf", test.filter],
        ...["-c:v", encoder.name],
        ...["-f", "null", "-"],
      ],
      { stdio: "ignore", timeout: 20_000 },
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Find what this machine can use. The worker calls it at its start, so that
 * the log shows the encoder before the first job.
 */
export function detectEncoder(): HwAccelState {
  if (cachedState) return cachedState;

  let encoders: Set<string>;
  let filters: Set<string>;

  try {
    const encoderResult = execFileSync("ffmpeg", ["-encoders", "-hide_banner"]);
    const filterResult = execFileSync("ffmpeg", ["-filters", "-hide_banner"]);

    encoders = new Set(
      encoderResult
        .toString()
        .split("\n")
        .map((line) => line.trim().split(/\s+/)[1])
        .filter(Boolean),
    );

    filters = new Set(
      filterResult
        .toString()
        .split("\n")
        .map((line) => {
          const match = /^\S+\s+(\w+)/.exec(line.trim());
          return match?.[1];
        })
        .filter(Boolean),
    );
  } catch {
    logger.warn("Failed to detect ffmpeg capabilities, using software encoder");
    cachedState = {
      selectedEncoder: SOFTWARE_ENCODER,
      hasHwTonemap: false,
    };
    return cachedState;
  }

  // Pick the first hardware encoder that the build supports and that works
  // on this machine. FFMPEG_ENCODER selects one encoder also when its test
  // fails: the test can be wrong, and the setting is an order.
  let selected: Encoder = SOFTWARE_ENCODER;
  for (const config of HW_ENCODERS) {
    if (env.FFMPEG_ENCODER && config.name !== env.FFMPEG_ENCODER) continue;
    if (!encoders.has(config.name) || !filters.has(config.scaleFilterName)) {
      if (env.FFMPEG_ENCODER) {
        logger.warn(
          `FFMPEG_ENCODER is ${config.name}, but this FFmpeg does not have it. The worker uses ${SOFTWARE_ENCODER.name}.`,
        );
      }
      continue;
    }
    if (!encoderWorks(config)) {
      if (!env.FFMPEG_ENCODER) {
        logger.info(`Encoder ${config.name} is not usable on this machine`);
        continue;
      }
      logger.warn(
        `FFMPEG_ENCODER is ${config.name}, but a test encode with it failed on this machine. Video jobs can fail.`,
      );
    }
    selected = config;
    break;
  }

  const hasHwTonemap = selected.combinedScaleTonemap
    ? filters.has(selected.scaleFilterName)
    : selected.tonemapFilterName !== null &&
      filters.has(selected.tonemapFilterName);

  cachedState = { selectedEncoder: selected, hasHwTonemap };

  logger.info(
    `HW accel detected: encoder=${selected.name}, hasHwTonemap=${hasHwTonemap}`,
  );

  return cachedState;
}

/**
 * The encoder for one video output. width and height are the size of the
 * output: the asked size, or the size of the source.
 */
export function getEncoder(
  needsHdrToSdr: boolean,
  width: number | null,
  height: number | null,
): Encoder {
  const state = detectEncoder();
  if (needsHdrToSdr && !state.hasHwTonemap) {
    return SOFTWARE_ENCODER;
  }
  // Measured: NVENC encodes H.264 from 146x50, VAAPI on the AMD node (Mesa
  // 25) from 128x128. libx264 takes every size.
  const name = state.selectedEncoder.name;
  if (
    width &&
    height &&
    ((name === "h264_nvenc" && (width < 146 || height < 50)) ||
      (name === "h264_vaapi" && (width < 128 || height < 128)))
  ) {
    return SOFTWARE_ENCODER;
  }
  return state.selectedEncoder;
}
