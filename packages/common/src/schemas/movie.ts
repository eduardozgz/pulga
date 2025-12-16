import { z } from "zod/v4";

const movieObjectSchema = z.object({
  id: z.string(),
  altTitle: z.string(),
  year: z.number().nullable(),
  tmdbId: z.number().nullable(),
  tmdbGenresIds: z.array(z.number()),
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
        query: z.object({
          search: z.string().optional(),
          skip: z.coerce.number().optional(),
          limit: z.coerce.number().optional(),
          published: z
            .string()
            .optional()
            .transform((value) => value === "true"),
          tmdbGenresIds: z.array(z.coerce.number()).optional(),
          year: z.coerce.number().optional(),
          sortBy: z.enum(["publishedAt"]).optional(),
          sortOrder: z.enum(["asc", "desc"]).optional(),
        }),
      },
      output: movieObjectSchema.array(),
    },
    get: {
      input: {
        params: z.object({
          id: z.string(),
        }),
      },
      output: movieObjectSchema,
    },
    getDisplayableSections: {
      output: z.object({
        unpublishedMovies: z.boolean(),
        genres: z.array(z.number()),
        hasNoGenreMovies: z.boolean(),
        hasRecentlyPublished: z.boolean(),
      }),
    },
    getAvailableYears: {
      output: z.array(z.number()),
    },
    getAvailableGenres: {
      output: z.array(z.number()),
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
