import { z } from "zod/v4";

const uploadObjectSchema = z.object({
  id: z.string(),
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
