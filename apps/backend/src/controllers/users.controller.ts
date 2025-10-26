import assert from "node:assert";
import type { Request, Response } from "express";

import { paginationQuerySchema, userUpdateSchema } from "@app/common/schemas";

import { UserService } from "../services/user.service";

export const listUsers = async (req: Request, res: Response) => {
  const { page, limit, search } = paginationQuerySchema.parse(req.query);

  const result = await UserService.listUsers(page, limit, search);

  return res.json(result);
};

export const getUser = async (req: Request, res: Response) => {
  const userId = req.params.id;

  assert(userId);

  const user = await UserService.getUser(userId);

  return res.json(user);
};

export const updateUser = async (req: Request, res: Response) => {
  const userData = userUpdateSchema.parse(req.body);
  const userId = req.params.id;

  assert(userId);

  const user = await UserService.updateUser(userId, userData);

  return res.json(user);
};

export const deleteUser = async (req: Request, res: Response) => {
  const userId = req.params.id;

  assert(userId);

  await UserService.deleteUser(userId);

  return res.sendStatus(204);
};

export const deleteMyUser = async (req: Request, res: Response) => {
  assert(req.session);
  const userId = req.session.user.id;

  assert(userId);

  await UserService.deleteUser(userId);

  return res.sendStatus(204);
};
