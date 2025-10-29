import assert from "node:assert";
import type { Request, Response } from "express";
import type { z } from "zod/v4";

import { uploadSchema } from "@app/common/schemas/upload.schema";

import { UploadService } from "../services/upload.service";

export const createUpload = async (req: Request, res: Response) => {
  assert(req.session);
  const { filename } = uploadSchema.api.create.input.query.parse(req.query);

  const id = await UploadService.create(filename, req.session.user.id);

  return res.json({ id } satisfies z.infer<
    typeof uploadSchema.api.create.output
  >);
};

export const getUpload = async (req: Request, res: Response) => {
  const { id } = uploadSchema.api.get.input.params.parse(req.params);
  const upload = await UploadService.get(id);
  return res.json(upload satisfies z.infer<typeof uploadSchema.api.get.output>);
};

export const uploadPart = async (req: Request, res: Response) => {
  const { id, index } = uploadSchema.api.uploadPart.input.params.parse(
    req.params,
  );
  const { sha256sum } = uploadSchema.api.uploadPart.input.query.parse(
    req.query,
  );

  const contentLength = parseInt(req.headers["content-length"] ?? "0", 10);

  await UploadService.savePart(id, index, req, sha256sum, contentLength);

  return res.sendStatus(204);
};

export const completeUpload = async (req: Request, res: Response) => {
  const { id } = uploadSchema.api.complete.input.params.parse(req.params);

  await UploadService.complete(id);

  return res.sendStatus(204);
};

export const deleteUpload = async (req: Request, res: Response) => {
  const { id } = uploadSchema.api.delete.input.params.parse(req.params);
  await UploadService.delete(id);
  return res.sendStatus(204);
};
