import assert from "node:assert";
import type { NextFunction, Request, Response } from "express";
import { Router } from "express";

import { KnownError } from "@app/common/errors";
import { hasPermission, Permission } from "@app/common/permissions";
import { uploadSchema } from "@app/common/schemas/upload";
import { db } from "@app/db";

import * as uploadController from "../controllers/upload.controller";
import { requireAuth } from "../middlewares/requireAuth";

export const uploadRouter = Router();

const requireOwnerShip = async (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  assert(req.session);

  const userId = req.session.user.id;

  const id = uploadSchema.api.get.input.params.parse(req.params).id;

  const upload = await db.upload.findUniqueOrThrow({
    where: { id },
  });

  if (upload.uploaderId !== userId) {
    throw new KnownError("FORBIDDEN");
  }

  next();
};

// Processors edit any movie, so they can read the upload behind a movie.
const requireOwnerShipOrMovieProcessor = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  assert(req.session);

  if (hasPermission(req.session.user.permissions, Permission.PROCESSOR)) {
    const id = uploadSchema.api.get.input.params.parse(req.params).id;
    const movie = await db.movie.findUnique({
      where: { uploadId: id },
      select: { id: true },
    });
    if (movie) return next();
  }

  await requireOwnerShip(req, res, next);
};

uploadRouter.post(
  "/",
  requireAuth(["UPLOADER"]),
  uploadController.createUpload,
);

uploadRouter.get(
  "/:id",
  requireAuth(["UPLOADER", "PROCESSOR"]),
  requireOwnerShipOrMovieProcessor,
  uploadController.getUpload,
);

uploadRouter.put(
  "/:id/part/:index",
  requireAuth(["UPLOADER"]),
  requireOwnerShip,
  uploadController.uploadPart,
);

uploadRouter.patch(
  "/:id/complete",
  requireAuth(["UPLOADER"]),
  requireOwnerShip,
  uploadController.completeUpload,
);

uploadRouter.delete(
  "/:id",
  requireAuth(["UPLOADER"]),
  requireOwnerShip,
  uploadController.deleteUpload,
);
