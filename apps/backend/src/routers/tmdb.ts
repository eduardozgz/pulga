import { Router } from "express";

import * as tmdbController from "../controllers/tmdb.controller";
import { requireAuth } from "../middlewares/requireAuth";

export const tmdbRouter = Router();

tmdbRouter.get("/genres", requireAuth(["BASIC"]), tmdbController.getGenres);

tmdbRouter.get("/search", requireAuth(["BASIC"]), tmdbController.searchMovies);

tmdbRouter.get(
  "/movie/bulk",
  requireAuth(["BASIC"]),
  tmdbController.getMovieDetailsBulk,
);

tmdbRouter.get(
  "/movie/:id",
  requireAuth(["BASIC"]),
  tmdbController.getMovieDetails,
);
