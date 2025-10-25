import { Router } from "express";

import { appSettingsRouter } from "./appsettings.router";
import { usersRouter } from "./users.router";

export const apiRouter = Router();

apiRouter.use("/users", usersRouter);
apiRouter.use("/appsettings", appSettingsRouter);
