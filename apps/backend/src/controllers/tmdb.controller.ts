import type { Request, Response } from "express";

import { tmdbSchema } from "@app/common/schemas/tmdb";
import { TmdbService } from "@app/services/tmdb";

/**
 * Get movie genres
 */
export const getGenres = async (req: Request, res: Response) => {
  const { language } = tmdbSchema.api.getGenres.input.query.parse(req.query);

  const genres = await TmdbService.getGenres(language);

  res.json(genres);
};

/**
 * Search for movies
 */
export const searchMovies = async (req: Request, res: Response) => {
  const { query, language } = tmdbSchema.api.searchMovies.input.query.parse(
    req.query,
  );

  const results = await TmdbService.searchMovies(query, language as "en-US");

  res.json(results);
};

/**
 * Get movie details by TMDB ID
 */
export const getMovieDetails = async (req: Request, res: Response) => {
  const { id } = tmdbSchema.api.getMovieDetails.input.params.parse(req.params);
  const { language } = tmdbSchema.api.getMovieDetails.input.query.parse(
    req.query,
  );

  const details = await TmdbService.getMovieDetails(id, language as "en-US");

  res.json(details);
};

/**
 * Get movie details for multiple TMDB IDs in bulk
 */
export const getMovieDetailsBulk = async (req: Request, res: Response) => {
  const { ids, language } =
    tmdbSchema.api.getMovieDetailsBulk.input.query.parse(req.query);

  const details = await TmdbService.getMovieDetailsBulk(
    ids,
    language as "en-US",
  );

  res.json(details);
};
