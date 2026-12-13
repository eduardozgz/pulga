import assert from "node:assert";
import type { Request, Response } from "express";
import type { z } from "zod/v4";

import { auth } from "@app/auth";
import { userSchema } from "@app/common/schemas/user";
import { UserService } from "@app/services/user";

import { env } from "../env";

export const listUsers = async (req: Request, res: Response) => {
  const { page, limit, search } = userSchema.api.list.input.query.parse(
    req.query,
  );

  const users = await UserService.getMany(page, limit, search);

  return res.json(users satisfies z.infer<typeof userSchema.api.list.output>);
};

export const getUser = async (req: Request, res: Response) => {
  const userId = userSchema.api.get.input.params.parse(req.params).id;

  const user = await UserService.get(userId);

  return res.json(user satisfies z.infer<typeof userSchema.api.get.output>);
};

export const updateUser = async (req: Request, res: Response) => {
  const userData = userSchema.api.update.input.body.parse(req.body);
  const userId = userSchema.api.update.input.params.parse(req.params).id;

  const user = await UserService.update(userId, userData);

  return res.json(user satisfies z.infer<typeof userSchema.api.update.output>);
};

export const deleteUser = async (req: Request, res: Response) => {
  const userId = userSchema.api.delete.input.params.parse(req.params).id;

  await UserService.delete(userId);

  return res.sendStatus(204);
};

export const deleteMyUser = async (req: Request, res: Response) => {
  assert(req.session);

  const userId = req.session.user.id;

  await UserService.delete(userId);

  return res.sendStatus(204);
};

export const claimAdmin = async (req: Request, res: Response) => {
  const { token } = userSchema.api.claimAdmin.input.query.parse(req.query);
  const session = await auth.api.getSession({ headers: req.headers });

  if (!session) {
    const claimLink = `${env.BACKEND_BASE_URL}${req.originalUrl}`;
    return res.redirect(
      `${env.FRONTEND_BASE_URL}/login?redirectTo=${encodeURIComponent(claimLink)}`,
    );
  }

  await UserService.claimAdmin(session.user.id, token);

  return res.redirect(env.FRONTEND_BASE_URL);
};
