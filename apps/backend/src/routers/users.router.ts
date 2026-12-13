import { Router } from "express";

import * as usersController from "../controllers/users.controller";
import { requireAuth } from "../middlewares/requireAuth";

export const usersRouter = Router();

usersRouter.get("/", requireAuth(["ADMIN"]), usersController.listUsers);
// The controller checks the session, to redirect visitors to the login page.
usersRouter.get("/claim-admin", usersController.claimAdmin);
usersRouter.get("/:id", requireAuth(["ADMIN"]), usersController.getUser);
usersRouter.put("/:id", requireAuth(["ADMIN"]), usersController.updateUser);
usersRouter.delete("/me", requireAuth(), usersController.deleteMyUser);
usersRouter.delete("/:id", requireAuth(["ADMIN"]), usersController.deleteUser);
