import type { z } from "zod/v4";

import type { transcodingSchema } from "@app/common/schemas/transcodings";
import type { uploadSchema } from "@app/common/schemas/upload";
import type { SvgIconComponent } from "@mui/icons-material";

export type Stream = z.infer<typeof uploadSchema.object>["streams"][number];
export type Transcoding = z.infer<typeof transcodingSchema.object>;

export type PresetNameKey =
  | "page.movies.edit.transcoding.presets.web"
  | "page.movies.edit.transcoding.presets.vr";

export interface Preset {
  id: string;
  nameKey: PresetNameKey;
  Icon: SvgIconComponent;
  compute: (streams: Stream[], fileBitrate: number | null) => Transcoding[];
}
