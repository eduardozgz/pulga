import type { NextFunction, Request, Response } from "express";

import { KnownError } from "@app/common/errors";

export const errorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
) => {
  if (err instanceof KnownError) {
    res.status(400).json({ error: err.message });
  } else {
    res
      .status(500)
      .json({ error: new KnownError("INTERNAL_SERVER_ERROR").message });
  }
};
