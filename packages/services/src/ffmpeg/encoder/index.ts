import { execFileSync } from "node:child_process";

import logger from "@app/logger";

import { NVENCEncoder } from "./NVENC";
import { QSVEncoder } from "./QSV";
import { SoftwareEncoder } from "./Software";
import { VAAPIEncoder } from "./VAAPI";
import { VideoToolBoxEncoder } from "./VideoToolBox";

export interface BuildVideoFiltersOptions {
  width: number | null;
  height: number | null;
  hdrToSdr: boolean;
}

export interface Encoder {
  name: string;
  hwaccelInputFlags: string[];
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
  new QSVEncoder(),
  new VAAPIEncoder(),
];

interface HwAccelState {
  selectedEncoder: Encoder;
  hasHwTonemap: boolean;
}

let cachedState: HwAccelState | null = null;

function detect(): HwAccelState {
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

  // Pick first HW encoder where both encoder and scale filter exist
  let selected: Encoder = SOFTWARE_ENCODER;
  for (const config of HW_ENCODERS) {
    if (encoders.has(config.name) && filters.has(config.scaleFilterName)) {
      selected = config;
      break;
    }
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

export function getEncoder(needsHdrToSdr: boolean): Encoder {
  const state = detect();
  if (needsHdrToSdr && !state.hasHwTonemap) {
    return SOFTWARE_ENCODER;
  }
  return state.selectedEncoder;
}
