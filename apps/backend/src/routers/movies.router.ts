import { Router } from "express";

import * as moviesController from "../controllers/movies.controller";
import { requireAuth } from "../middlewares/requireAuth";

export const moviesRouter = Router();

moviesRouter.get("/", requireAuth(["BASIC"]), moviesController.getMovies);
moviesRouter.get(
  "/displayable-sections",
  requireAuth(["BASIC"]),
  moviesController.getDisplayableSections,
);
moviesRouter.get(
  "/available-years",
  requireAuth(["BASIC"]),
  moviesController.getAvailableYears,
);
moviesRouter.get(
  "/available-genres",
  requireAuth(["BASIC"]),
  moviesController.getAvailableGenres,
);
moviesRouter.get("/:id", requireAuth(["BASIC"]), moviesController.getMovie);
moviesRouter.get("/:id/playlist", moviesController.generatePlaylist);

moviesRouter.patch(
  "/:id",
  requireAuth(["PROCESSOR"]),
  moviesController.updateMovie,
);
moviesRouter.delete(
  "/:id",
  requireAuth(["PROCESSOR"]),
  moviesController.deleteMovie,
);
