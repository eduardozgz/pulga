import type { Request, Response } from "express";
import type { z } from "zod/v4";

import { transcodingSchema } from "@app/common/schemas/transcodings";
import { TranscodingService } from "@app/services/transcoding";

export const getTranscodings = async (req: Request, res: Response) => {
  const { movieId } = transcodingSchema.api.get.input.params.parse(req.params);

  const transcodings = await TranscodingService.get(movieId);

  return res.json(
    transcodings satisfies z.infer<typeof transcodingSchema.api.get.output>,
  );
};

export const updateTranscodings = async (req: Request, res: Response) => {
  const { movieId } = transcodingSchema.api.update.input.params.parse(
    req.params,
  );
  const data = transcodingSchema.api.update.input.body.parse(req.body);

  await TranscodingService.update(movieId, data);

  return res.status(204).send();
};

export const freezeTranscodings = async (req: Request, res: Response) => {
  const { movieId } = transcodingSchema.api.freeze.input.params.parse(
    req.params,
  );

  await TranscodingService.freeze(movieId);

  return res.status(204).send();
};

export const performTranscoding = async (req: Request, res: Response) => {
  const { movieId, transcodingId } =
    transcodingSchema.api.perform.input.params.parse(req.params);

  await TranscodingService.performTranscoding(movieId, transcodingId);

  return res.status(204).send();
};

export const cancelTranscoding = async (req: Request, res: Response) => {
  const { movieId, transcodingId } =
    transcodingSchema.api.cancel.input.params.parse(req.params);

  await TranscodingService.cancelTranscoding(movieId, transcodingId);

  return res.status(204).send();
};

export const getProgress = async (req: Request, res: Response) => {
  const { movieId, transcodingId } =
    transcodingSchema.api.getProgress.input.params.parse(req.params);

  const progress = await TranscodingService.getProgress(movieId, transcodingId);

  return res.json(
    progress satisfies z.infer<typeof transcodingSchema.api.getProgress.output>,
  );
};
