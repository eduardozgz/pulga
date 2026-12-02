import { Router } from "express";

import { requireAuth } from "~/middlewares/requireAuth";
import * as transcodingController from "../controllers/transcoding.controller";

export const transcodingsRouter = Router();

transcodingsRouter.get(
  "/:movieId",
  requireAuth(["BASIC"]),
  transcodingController.getTranscodings,
);
transcodingsRouter.put(
  "/:movieId",
  requireAuth(["PROCESSOR"]),
  transcodingController.updateTranscodings,
);
transcodingsRouter.get(
  "/:movieId/frozen",
  requireAuth(["PROCESSOR"]),
  transcodingController.getFrozen,
);
transcodingsRouter.post(
  "/:movieId/freeze",
  requireAuth(["PROCESSOR"]),
  transcodingController.freezeTranscodings,
);
transcodingsRouter.post(
  "/:movieId/perform",
  requireAuth(["PROCESSOR"]),
  transcodingController.performTranscodings,
);
transcodingsRouter.post(
  "/:movieId/cancel",
  requireAuth(["PROCESSOR"]),
  transcodingController.cancelTranscodings,
);
transcodingsRouter.get(
  "/:movieId/progress",
  requireAuth(["PROCESSOR"]),
  transcodingController.getProgress,
);
