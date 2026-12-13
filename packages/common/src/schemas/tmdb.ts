import { AvailableLanguages } from "tmdb-ts";
import { z } from "zod/v4";

const availableLanguagesSchema = z.enum(AvailableLanguages);

const genreSchema = z.object({
  id: z.number(),
  name: z.string(),
});

const tmdbSearchResultSchema = z.object({
  id: z.number(),
  title: z.string(),
  overview: z.string().nullable(),
  releaseDate: z.string().nullable(),
  posterUrl: z.string().nullable(),
  genreIds: z.array(z.number()),
});

const tmdbMovieDetailsSchema = z.object({
  id: z.number(),
  title: z.string(),
  overview: z.string().nullable(),
  releaseDate: z.string().nullable(),
  year: z.number().nullable(),
  genresIds: z.array(z.number()),
  posterUrl: z.string().nullable(),
  backdropUrl: z.string().nullable(),
});

export type TmdbGenre = z.infer<typeof genreSchema>;
export type TmdbSearchResult = z.infer<typeof tmdbSearchResultSchema>;
export type TmdbMovieDetails = z.infer<typeof tmdbMovieDetailsSchema>;

export const tmdbSchema = {
  redis: {
    keys: {
      config: () => "tmdb:config",
      genres: (language: string) => `tmdb:genres:${language}`,
      movie: (tmdbId: number, language: string) =>
        `tmdb:movie:${tmdbId}:${language}`,
    },
  },
  api: {
    getGenres: {
      input: {
        query: z.object({
          language: availableLanguagesSchema.optional().default("en-US"),
        }),
      },
      output: z.array(genreSchema),
    },

    searchMovies: {
      input: {
        query: z.object({
          query: z.string().min(1),
          year: z.coerce.number().optional(),
          language: availableLanguagesSchema.optional().default("en-US"),
        }),
      },
      output: z.array(tmdbSearchResultSchema),
    },

    getMovieDetails: {
      input: {
        params: z.object({
          id: z.coerce.number(),
        }),
        query: z.object({
          language: availableLanguagesSchema.optional().default("en-US"),
        }),
      },
      output: tmdbMovieDetailsSchema,
    },

    getMovieDetailsBulk: {
      input: {
        query: z.object({
          ids: z.array(z.coerce.number()),
          language: availableLanguagesSchema.optional().default("en-US"),
        }),
      },
      output: z.record(z.string(), tmdbMovieDetailsSchema),
    },
  },
};
