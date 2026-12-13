import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod/v4";

import { KnownError } from "@app/common/errors";

export const errorHandlerZod = (
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: new KnownError("BAD_REQUEST").message,
      issues: err.issues.map(({ path, message }) => ({
        path: path.join("."),
        message,
      })),
    });
  }
  next(err);
};
