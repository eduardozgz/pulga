import type { Request, Response } from "express";
import type { z } from "zod/v4";

import { movieSchema } from "@app/common/schemas/movie";
import { MovieService } from "@app/services/movie";
import { TranscodingService } from "@app/services/transcoding";

export const getMovies = async (req: Request, res: Response) => {
  const query = movieSchema.api.getMany.input.query.parse(req.query);

  const movies = await MovieService.getMovies(query);

  return res.json(
    movies satisfies z.infer<typeof movieSchema.api.getMany.output>,
  );
};

export const getDisplayableSections = async (_req: Request, res: Response) => {
  const sections = await MovieService.displayableSections();
  return res.json(
    sections satisfies z.infer<
      typeof movieSchema.api.getDisplayableSections.output
    >,
  );
};

export const getAvailableYears = async (_req: Request, res: Response) => {
  const years = await MovieService.getAvailableYears();
  return res.json(
    years satisfies z.infer<typeof movieSchema.api.getAvailableYears.output>,
  );
};

export const getAvailableGenres = async (_req: Request, res: Response) => {
  const genres = await MovieService.getAvailableGenres();
  return res.json(
    genres satisfies z.infer<typeof movieSchema.api.getAvailableGenres.output>,
  );
};

export const getMovie = async (req: Request, res: Response) => {
  const { id } = movieSchema.api.get.input.params.parse(req.params);
  const movie = await MovieService.getMovie(id);
  return res.json(movie satisfies z.infer<typeof movieSchema.api.get.output>);
};

export const updateMovie = async (req: Request, res: Response) => {
  const { id } = movieSchema.api.update.input.params.parse(req.params);
  const movieData = movieSchema.api.update.input.body.parse(req.body);

  const movie = await MovieService.updateMovie(id, movieData);
  return res.json(movie satisfies z.infer<typeof movieSchema.object>);
};

export const deleteMovie = async (req: Request, res: Response) => {
  const { id } = movieSchema.api.delete.input.params.parse(req.params);
  await MovieService.deleteMovie(id);
  return res.sendStatus(204);
};

export const generatePlaylist = async (req: Request, res: Response) => {
  const { id } = movieSchema.api.generatePlaylist.input.params.parse(
    req.params,
  );
  const { streamsIds } = movieSchema.api.generatePlaylist.input.query.parse(
    req.query,
  );
  const playlist = await TranscodingService.generatePlaylist(id, streamsIds);

  return res.contentType("application/vnd.apple.mpegurl").send(playlist).end();
};
