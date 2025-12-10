import { z } from "zod/v4";

export const mediaTypeSchema = z.enum(["VIDEO", "AUDIO", "SUBTITLES"]);
