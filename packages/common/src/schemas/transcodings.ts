import { z } from "zod/v4";

import { mediaTypeSchema } from "./mediaType";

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

// The hardware encoders take at most 4096 pixels, and H.264 with 4:2:0
// colour needs even sizes
export const OUTPUT_SIZE = { min: 16, max: 4096 };

const outputSizeSchema = z
  .number()
  .int()
  .multipleOf(2)
  .min(OUTPUT_SIZE.min)
  .max(OUTPUT_SIZE.max)
  .nullable()
  .optional();

// Bits per second. Outside these ranges the encoders fail or write a stream
// that does not play.
export const BITRATE = {
  VIDEO: { min: 100_000, max: 100_000_000 },
  AUDIO: { min: 16_000, max: 1_000_000 },
  SUBTITLES: null,
};

// For an audio output that has no bitrate
export const AUDIO_BITRATE_PER_CHANNEL = 96_000;

export const defaultAudioBitrate = (channels: number) =>
  Math.min(BITRATE.AUDIO.max, AUDIO_BITRATE_PER_CHANNEL * channels);

export const transcodingUpdateSchema = transcodingObjectSchema
  .omit({
    ready: true,
    readyAt: true,
  })
  .extend({
    settings: transcodingSettingsSchema.partial().extend({
      // Keep codec required
      codec: z.string(),
      width: outputSizeSchema,
      height: outputSizeSchema,
    }),
  })
  .refine(
    ({ settings }) => (settings.width == null) === (settings.height == null),
    {
      path: ["settings", "height"],
      error: "Give a width and a height, or none",
    },
  )
  .refine(
    ({ type, settings }) => {
      const range = BITRATE[type];
      if (!range || settings.bitrate == null) return true;
      return settings.bitrate >= range.min && settings.bitrate <= range.max;
    },
    { path: ["settings", "bitrate"], error: "The bitrate is out of range" },
  );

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
  waiting: z.boolean().optional(),
});

export type TranscodingProgress = z.infer<typeof transcodingProgressSchema>;

export const transcodingSchema = {
  redis: {
    channels: {
      cancel: () => "movie:transcoding:cancel",
    },
  },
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
