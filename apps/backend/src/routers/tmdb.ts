import { Router } from "express";

import * as tmdbController from "../controllers/tmdb.controller";
import { requireAuth } from "../middlewares/requireAuth";

export const tmdbRouter = Router();

tmdbRouter.get("/genres", requireAuth(), tmdbController.getGenres);

tmdbRouter.get("/search", requireAuth(), tmdbController.searchMovies);

tmdbRouter.get(
  "/movie/bulk",
  requireAuth(),
  tmdbController.getMovieDetailsBulk,
);

tmdbRouter.get("/movie/:id", requireAuth(), tmdbController.getMovieDetails);
