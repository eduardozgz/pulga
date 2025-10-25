import type { Request, Response } from "express";

import { appSettingsUpdateSchema } from "@app/common/schemas";

import { AppSettingsService } from "../services/appsettings.service";

export const getAppSettings = async (_req: Request, res: Response) => {
  const appSettings = await AppSettingsService.getAppSettings();

  return res.json(appSettings);
};

export const updateAppSettings = async (req: Request, res: Response) => {
  const data = appSettingsUpdateSchema.parse(req.body);

  const appSettings = await AppSettingsService.updateAppSettings(data);

  return res.json(appSettings);
};
