import type { NextFunction, Request, Response } from "express";

import type { KnownErrorNames } from "@app/common/errors";
import { KnownError } from "@app/common/errors";
import logger from "@app/logger";

const knownErrorStatus: Partial<Record<KnownErrorNames, number>> = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CHECKSUM_MISMATCH: 422,
};

// express.json refuses a body that it cannot read (invalid JSON, too large)
// with an error that has a 4xx status: that is the client's fault.
const isClientHttpError = (err: unknown): err is { status: number } =>
  typeof err === "object" &&
  err !== null &&
  "status" in err &&
  typeof err.status === "number" &&
  err.status >= 400 &&
  err.status < 500;

export const errorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
) => {
  if (err instanceof Error) {
    logger.error(err.message, {
      path: req.path,
      stack: err.stack,
    });
  }
  if (err instanceof KnownError) {
    res
      .status(knownErrorStatus[err.message] ?? 400)
      .json({ error: err.message });
  } else if (isClientHttpError(err)) {
    res
      .status(err.status)
      .json({ error: new KnownError("BAD_REQUEST").message });
  } else {
    res
      .status(500)
      .json({ error: new KnownError("INTERNAL_SERVER_ERROR").message });
  }
};
