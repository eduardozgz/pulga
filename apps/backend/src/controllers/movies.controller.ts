import type { Request, Response } from "express";
import type { z } from "zod/v4";

import { movieSchema } from "@app/common/schemas/movie";
import { MovieService } from "@app/services/movie";

export const getMovies = async (req: Request, res: Response) => {
  const query = movieSchema.api.getMany.input.query.parse(req.query);

  const movies = await MovieService.getMovies(query);

  return res.json(
    movies satisfies z.infer<typeof movieSchema.api.getMany.output>,
  );
};

export const getCategories = async (req: Request, res: Response) => {
  const categories = await MovieService.getCategories();
  return res.json(
    categories satisfies z.infer<typeof movieSchema.api.getCategories.output>,
  );
};

export const getUnpublishedMovies = async (req: Request, res: Response) => {
  const unpublishedMovies = await MovieService.getUnpublishedMovies();
  return res.json(
    unpublishedMovies satisfies z.infer<
      typeof movieSchema.api.getUnpublishedMovies.output
    >,
  );
};

export const getMovie = async (req: Request, res: Response) => {
  const { id } = movieSchema.api.get.input.query.parse(req.query);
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

export const generatePlaylist = (req: Request, res: Response) => {
  const { id } = movieSchema.api.generatePlaylist.input.params.parse(
    req.params,
  );
  const { streamsIds } = movieSchema.api.generatePlaylist.input.query.parse(
    req.query,
  );
  const playlist = MovieService.generatePlaylist(id, streamsIds);
  return res.json(playlist);
};
