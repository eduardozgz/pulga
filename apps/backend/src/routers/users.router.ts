import { Router } from "express";

import * as usersController from "../controllers/users.controller";
import { requireAuth } from "../lib/requireAuth";

export const usersRouter = Router();

usersRouter.get("/", requireAuth(["ADMIN"]), usersController.listUsers);
usersRouter.put("/:id", requireAuth(["ADMIN"]), usersController.updateUser);
usersRouter.delete("/:id", requireAuth(["ADMIN"]), usersController.deleteUser);
usersRouter.delete("/me", requireAuth(), usersController.deleteMyUser);
