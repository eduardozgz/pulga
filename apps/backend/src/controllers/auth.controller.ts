import type { Request, Response } from "express";
import type { z } from "zod/v4";

import type { authSchema } from "@app/common/schemas/auth";
import { enabledSocialProviders } from "@app/auth";

export const getAuthProviders = (_req: Request, res: Response) => {
  return res.json(
    enabledSocialProviders satisfies z.infer<
      typeof authSchema.api.getAuthProviders.output
    >,
  );
};
