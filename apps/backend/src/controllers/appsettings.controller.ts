import type { Request, Response } from "express";
import type { z } from "zod/v4";

import { appSettingsSchema } from "@app/common/schemas/appSettings.schema";

import { AppSettingsService } from "../services/appsettings.service";

export const getAppSettings = async (_req: Request, res: Response) => {
  const appSettings = await AppSettingsService.getAppSettings();

  return res.json(
    appSettings satisfies z.infer<typeof appSettingsSchema.api.get.output>,
  );
};

export const updateAppSettings = async (req: Request, res: Response) => {
  const data = appSettingsSchema.api.update.input.body.parse(req.body);

  const appSettings = await AppSettingsService.updateAppSettings(data);

  return res.json(
    appSettings satisfies z.infer<typeof appSettingsSchema.api.update.output>,
  );
};
