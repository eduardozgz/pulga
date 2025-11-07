import { Router } from "express";

import * as roomsController from "../controllers/rooms.controller";
import { requireAuth } from "../middlewares/requireAuth";

export const roomsRouter = Router();

roomsRouter.get("/", requireAuth(["BASIC"]), roomsController.getRooms);
roomsRouter.post("/", requireAuth(["BASIC"]), roomsController.createRoom);
roomsRouter.get("/:id", requireAuth(["BASIC"]), roomsController.getRoom);
roomsRouter.put("/:id", requireAuth(["BASIC"]), roomsController.updateRoom);
roomsRouter.delete("/:id", requireAuth(["BASIC"]), roomsController.deleteRoom);
