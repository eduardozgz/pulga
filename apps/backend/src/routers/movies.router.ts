import { Router } from "express";

import * as moviesController from "../controllers/movies.controller";
import { requireAuth } from "../middlewares/requireAuth";

export const moviesRouter = Router();

moviesRouter.get("/", requireAuth(), moviesController.getMovies);
moviesRouter.get("/categories", requireAuth(), moviesController.getCategories);
moviesRouter.get(
  "/unpublished",
  requireAuth(["PROCESSOR"]),
  moviesController.getUnpublishedMovies,
);
moviesRouter.get("/:id", requireAuth(), moviesController.getMovie);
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
moviesRouter.get(
  "/:id/playlist",
  requireAuth(),
  moviesController.generatePlaylist,
);
