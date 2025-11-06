import { Router } from "express";

import { requireAuth } from "~/middlewares/requireAuth";
import * as transcodingController from "../controllers/transcoding.controller";

export const transcodingsRouter = Router();

transcodingsRouter.get(
  "/:movieId",
  requireAuth(["PROCESSOR"]),
  transcodingController.getTranscodings,
);
transcodingsRouter.put(
  "/:movieId",
  requireAuth(["PROCESSOR"]),
  transcodingController.updateTranscodings,
);
transcodingsRouter.post(
  "/:movieId/freeze",
  requireAuth(["PROCESSOR"]),
  transcodingController.freezeTranscodings,
);
transcodingsRouter.post(
  "/:movieId/:transcodingId/perform",
  requireAuth(["PROCESSOR"]),
  transcodingController.performTranscoding,
);
transcodingsRouter.post(
  "/:movieId/:transcodingId/cancel",
  requireAuth(["PROCESSOR"]),
  transcodingController.cancelTranscoding,
);
transcodingsRouter.get(
  "/:movieId/:transcodingId/progress",
  requireAuth(["PROCESSOR"]),
  transcodingController.getProgress,
);
