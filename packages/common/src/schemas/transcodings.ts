import { z } from "zod/v4";

import { mediaTypeSchema } from "./mediaType";

export const transcodingPerformPayloadSchema = z.object({
  movieId: z.string(),
  transcodingId: z.string(),
});

export const transcodingCancelPayloadSchema =
  transcodingPerformPayloadSchema.extend({});

export const transcodingSettingsSchema = z.object({
  bitrate: z.number().nullable(),
  width: z.number().nullable(),
  height: z.number().nullable(),
  codec: z.string(),
  hdrToSdr: z.boolean().nullable(),
  audioChannels: z.number().nullable(),
  audioNormalize: z.boolean().nullable(),
});

export const transcodingObjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  inputIndex: z.number(),
  type: mediaTypeSchema,
  language: z.string(),
  settings: transcodingSettingsSchema,
  ready: z.boolean(),
  readyAt: z.coerce.date().nullable(),
});

export const transcodingUpdateSchema = transcodingObjectSchema
  .omit({
    ready: true,
    readyAt: true,
  })
  .extend({
    settings: transcodingSettingsSchema.partial().extend({
      // Keep codec required
      codec: z.string(),
    }),
  });

export type Transcoding = z.infer<typeof transcodingObjectSchema>;
export type TranscodingUpdate = z.infer<typeof transcodingUpdateSchema>;

export const transcodingProgressSchema = z.object({
  percent: z.number(),
  fps: z.number().optional(),
  speed: z.number().optional(),
  currentTime: z.number().optional(),
  totalDuration: z.number().optional(),
  updatedAt: z.string(),
  error: z.string().nullable().optional(),
});

export const transcodingSchema = {
  object: transcodingObjectSchema,
  update: transcodingUpdateSchema,
  api: {
    get: {
      input: {
        params: z.object({
          movieId: z.string(),
        }),
      },
      output: transcodingObjectSchema.array(),
    },

    update: {
      input: {
        params: z.object({
          movieId: z.string(),
        }),
        body: transcodingUpdateSchema.array(),
      },
    },
    freeze: {
      input: {
        params: z.object({
          movieId: z.string(),
        }),
      },
    },
    getFrozen: {
      input: {
        params: z.object({
          movieId: z.string(),
        }),
      },
      output: z.object({
        frozen: z.boolean(),
      }),
    },
    perform: {
      input: {
        params: z.object({
          movieId: z.string(),
        }),
        body: z.object({
          transcodingIds: z.string().array(),
        }),
      },
    },
    cancel: {
      input: {
        params: z.object({
          movieId: z.string(),
        }),
        body: z.object({
          transcodingIds: z.string().array(),
        }),
      },
    },
    getProgress: {
      input: {
        params: z.object({
          movieId: z.string(),
        }),
      },
      output: z.record(z.string(), transcodingProgressSchema),
    },
  },
};
