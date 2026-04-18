import type { Preset } from "./types";
import { vrPreset } from "./vr";
import { webPreset } from "./web";

export const presets: readonly Preset[] = [webPreset, vrPreset];

export type { Preset, Stream, Transcoding } from "./types";
