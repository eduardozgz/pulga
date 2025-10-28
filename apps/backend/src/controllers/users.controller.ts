import assert from "node:assert";
import type { Request, Response } from "express";
import type { z } from "zod/v4";

import { userSchema } from "@app/common/schemas/user.schema";

import { UserService } from "../services/user.service";

export const listUsers = async (req: Request, res: Response) => {
  const { page, limit, search } = userSchema.api.list.input.query.parse(
    req.query,
  );

  const users = await UserService.listUsers(page, limit, search);

  return res.json(users satisfies z.infer<typeof userSchema.api.list.output>);
};

export const getUser = async (req: Request, res: Response) => {
  const userId = userSchema.api.get.input.params.parse(req.params).id;

  const user = await UserService.getUser(userId);

  return res.json(user satisfies z.infer<typeof userSchema.api.get.output>);
};

export const updateUser = async (req: Request, res: Response) => {
  const userData = userSchema.api.update.input.body.parse(req.body);
  const userId = userSchema.api.update.input.params.parse(req.params).id;

  const user = await UserService.updateUser(userId, userData);

  return res.json(user satisfies z.infer<typeof userSchema.api.update.output>);
};

export const deleteUser = async (req: Request, res: Response) => {
  const userId = userSchema.api.delete.input.params.parse(req.params).id;

  await UserService.deleteUser(userId);

  return res.sendStatus(204);
};

export const deleteMyUser = async (req: Request, res: Response) => {
  assert(req.session);

  const userId = req.session.user.id;

  await UserService.deleteUser(userId);

  return res.sendStatus(204);
};
