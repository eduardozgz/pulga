import { z } from "zod/v4";

import { paginatedResponseSchema, paginationQuerySchema } from "./pagination";

const movieObjectSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  year: z.number().nullable(),
  categories: z.array(z.string()),
  posterUrl: z.string().nullable(),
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

const getManyMoviesInputSchema = paginationQuerySchema.extend({
  text: z.string().optional(),
  categories: z.array(z.string()).optional(),
  year: z.number().optional(),
});

export type GetManyMoviesInput = z.infer<typeof getManyMoviesInputSchema>;

export const movieSchema = {
  object: movieObjectSchema,
  update: movieUpdateSchema,
  api: {
    getMany: {
      input: {
        query: getManyMoviesInputSchema,
      },
      output: paginatedResponseSchema(movieObjectSchema),
    },

    getCategories: {
      output: z.array(z.string()),
    },

    getUnpublishedMovies: {
      output: z.array(movieObjectSchema),
    },

    get: {
      input: {
        query: z.object({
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
