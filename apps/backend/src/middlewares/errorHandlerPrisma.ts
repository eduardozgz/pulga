import type { NextFunction, Request, Response } from "express";

import { KnownError } from "@app/common/errors";
import { Prisma } from "@app/db/client";

// Prisma reports an id that is not a valid ObjectId as P2023. It uses the same
// code for a record that does not match the schema, which is a server error.
const isMalformedId = (err: Prisma.PrismaClientKnownRequestError) =>
  err.code === "P2023" && err.message.includes("Malformed ObjectID");

export const errorHandlerPrisma = (
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2025" || isMalformedId(err)) {
      return res
        .status(404)
        .json({ error: new KnownError("NOT_FOUND").message });
    }
    if (err.code === "P2002") {
      return res
        .status(400)
        .json({ error: new KnownError("BAD_REQUEST").message });
    }
  }
  next(err);
};
