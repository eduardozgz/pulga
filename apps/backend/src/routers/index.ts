import { Router } from "express";

import { usersRouter } from "./users.router";

export const apiRouter = Router();

apiRouter.use("/users", usersRouter);
