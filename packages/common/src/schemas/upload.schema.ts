import { z } from "zod/v4";

const uploadObjectSchema = z.object({
  id: z.string(),
  token: z.string(),
  partPrefix: z.string(),
  uploadedParts: z.array(z.number()),
  completed: z.boolean(),
  filename: z.string(),
});

export const uploadSchema = {
  object: uploadObjectSchema,
  api: {
    create: {
      input: {
        params: z.object({
          filename: z.string(),
        }),
      },
      output: z.object({
        token: z.string(),
      }),
    },

    get: {
      input: {
        params: z.object({
          token: z.string(),
        }),
      },
      output: uploadObjectSchema,
    },

    uploadPart: {
      input: {
        params: z.object({
          token: z.string(),
          index: z.number(),
        }),
        query: z.object({
          sha256sum: z.string(),
        }),
      },
    },

    completeUpload: {
      input: {
        params: z.object({
          token: z.string(),
        }),
      },
    },

    cancelUpload: {
      input: {
        params: z.object({
          token: z.string(),
        }),
      },
    },
  },
};
