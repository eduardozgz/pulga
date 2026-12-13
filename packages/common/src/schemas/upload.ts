import { z } from "zod/v4";

import { mediaTypeSchema } from "./mediaType";

const uploadObjectSchema = z.object({
  id: z.string(),
  partPrefix: z.string(),
  uploadedParts: z.array(z.number()),
  completed: z.boolean(),
  filename: z.string(),
  streams: z
    .object({
      index: z.number(),
      name: z.string(),
      type: mediaTypeSchema,
      language: z.string(),
      codec: z.string(),
      bitrate: z.number().nullable(),
      width: z.number().nullable(),
      height: z.number().nullable(),
      isHdr: z.boolean().nullable(),
      channels: z.number().nullable(),
      rotation: z.number().nullable(),
      isInterlaced: z.boolean().nullable(),
      isDolbyVisionOnly: z.boolean().nullable(),
    })
    .array(),
  duration: z.number(),
  bitrate: z.number().nullable(),
});

export const uploadSchema = {
  object: uploadObjectSchema,
  api: {
    create: {
      input: {
        query: z.object({
          filename: z.string(),
        }),
      },
      output: z.object({
        id: z.string(),
      }),
    },

    get: {
      input: {
        params: z.object({
          id: z.string(),
        }),
      },
      output: uploadObjectSchema,
    },

    uploadPart: {
      input: {
        params: z.object({
          id: z.string(),
          index: z.coerce.number(),
        }),
        query: z.object({
          sha256sum: z.string(),
        }),
      },
    },

    complete: {
      input: {
        params: z.object({
          id: z.string(),
        }),
      },
    },

    delete: {
      input: {
        params: z.object({
          id: z.string(),
        }),
      },
    },
  },
};
