import { Router } from "express";

import * as authController from "../controllers/auth.controller";
import { appSettingsRouter } from "./appsettings.router";
import { moviesRouter } from "./movies.router";
import { roomsRouter } from "./rooms.router";
import { tmdbRouter } from "./tmdb";
import { transcodingsRouter } from "./transcodings.router";
import { uploadRouter } from "./upload.router";
import { usersRouter } from "./users.router";

export const apiRouter = Router();

apiRouter.use("/users", usersRouter);
apiRouter.use("/appsettings", appSettingsRouter);
apiRouter.use("/uploads", uploadRouter);
apiRouter.use("/movies", moviesRouter);
apiRouter.use("/tmdb", tmdbRouter);
apiRouter.use("/transcodings", transcodingsRouter);
apiRouter.use("/rooms", roomsRouter);
apiRouter.get("/auth-providers", authController.getAuthProviders);
