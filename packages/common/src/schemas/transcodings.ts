import { z } from "zod/v4";

export const transcodingCancelPayloadSchema = z.object({
  movieId: z.string(),
  transcodingId: z.string(),
});

export const transcodingProgressSchema = z.object({
  percent: z.number(),
  fps: z.number().optional(),
  speed: z.number().optional(),
  updatedAt: z.string(),
});
