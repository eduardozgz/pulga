import { Router } from "express";

import { roomSchema } from "@app/common/schemas/room";
import { GatewayService } from "@app/services/gateway";

import * as roomsController from "../controllers/rooms.controller";
import { requireAuth } from "../middlewares/requireAuth";

export const roomsRouter = Router();

roomsRouter.get("/", requireAuth(["BASIC"]), roomsController.getRooms);
roomsRouter.post("/", requireAuth(["BASIC"]), roomsController.createRoom);
roomsRouter.get("/:id", requireAuth(["BASIC"]), roomsController.getRoom);
roomsRouter.put("/:id", requireAuth(["BASIC"]), roomsController.updateRoom);
roomsRouter.delete("/:id", requireAuth(["BASIC"]), roomsController.deleteRoom);
roomsRouter.get(
  "/:id/users",
  requireAuth(["BASIC"]),
  roomsController.getRoomUsers,
);
roomsRouter.get(
  "/:id/state",
  requireAuth(["BASIC"]),
  roomsController.getRoomState,
);

GatewayService.getInstance().registerHandler(
  roomSchema.GATEWAY_EVENT_ID_PREFIX,
  roomsController.handleRoomGatewayEvent,
);
