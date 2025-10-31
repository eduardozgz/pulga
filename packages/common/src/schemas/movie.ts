import { z } from "zod/v4";

import { paginatedResponseSchema, paginationQuerySchema } from "./pagination";

const movieObjectSchema = z.object({
  id: z.string(),
  altTitle: z.string(),
  altYear: z.number().nullable(),
  tmdbId: z.number().nullable(),
  published: z.boolean(),
  publishedAt: z.coerce.date().nullable(),
  uploadId: z.string(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

const movieUpdateSchema = movieObjectSchema
  .omit({
    id: true,
    createdAt: true,
    updatedAt: true,
    uploadId: true,
    publishedAt: true,
  })
  .partial();

export type Movie = z.infer<typeof movieObjectSchema>;
export type MovieUpdate = z.infer<typeof movieUpdateSchema>;

export const movieSchema = {
  object: movieObjectSchema,
  update: movieUpdateSchema,
  api: {
    getMany: {
      input: {
        query: paginationQuerySchema,
      },
      output: paginatedResponseSchema(movieObjectSchema),
    },
    getUnpublishedMovies: {
      output: z.array(movieObjectSchema),
    },

    get: {
      input: {
        params: z.object({
          id: z.string(),
        }),
      },
      output: movieObjectSchema,
    },

    update: {
      input: {
        params: z.object({
          id: z.string(),
        }),
        body: movieUpdateSchema,
      },
      output: movieObjectSchema,
    },

    delete: {
      input: {
        params: z.object({
          id: z.string(),
        }),
        body: movieUpdateSchema,
      },
    },

    generatePlaylist: {
      input: {
        params: z.object({
          id: z.string(),
        }),
        query: z.object({
          streamsIds: z.array(z.string()),
        }),
      },
      output: z.string(),
    },
  },
};
