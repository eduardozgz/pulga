import { Router } from "express";

import * as appSettingsController from "../controllers/appsettings.controller";
import { requireAuth } from "../middlewares/requireAuth";

export const appSettingsRouter = Router();

appSettingsRouter.get(
  "/",
  requireAuth(["ADMIN"]),
  appSettingsController.getAppSettings,
);
appSettingsRouter.put(
  "/",
  requireAuth(["ADMIN"]),
  appSettingsController.updateAppSettings,
);
