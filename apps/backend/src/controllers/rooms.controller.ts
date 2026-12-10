import assert from "node:assert";
import type { Request, Response } from "express";
import type { WebSocket } from "ws";
import type { z } from "zod/v4";

import type { GatewayHandler } from "@app/services/gateway";
import { KnownError } from "@app/common/errors";
import { roomSchema } from "@app/common/schemas/room";
import { GatewayService } from "@app/services/gateway";
import { RoomService } from "@app/services/room";

export const getRooms = async (req: Request, res: Response) => {
  const query = roomSchema.api.getMany.input.query.parse(req.query);

  const rooms = await RoomService.getMany(query);

  return res.json(
    rooms satisfies z.infer<typeof roomSchema.api.getMany.output>,
  );
};

export const createRoom = async (req: Request, res: Response) => {
  assert(req.session);

  const roomData = roomSchema.api.create.input.body.parse(req.body);

  const room = await RoomService.create({
    ...roomData,
    ownerId: req.session.user.id,
  });

  return res
    .status(201)
    .json(room satisfies z.infer<typeof roomSchema.api.create.output>);
};

export const getRoom = async (req: Request, res: Response) => {
  const roomId = roomSchema.api.get.input.params.parse(req.params).id;

  const room = await RoomService.get(roomId);

  return res.json(room satisfies z.infer<typeof roomSchema.api.get.output>);
};

export const updateRoom = async (req: Request, res: Response) => {
  assert(req.session);

  const roomId = roomSchema.api.update.input.params.parse(req.params).id;
  const roomData = roomSchema.api.update.input.body.parse(req.body);

  const updatedRoom = await RoomService.update(
    roomId,
    roomData,
    req.session.user.id,
  );
  return res.json(
    updatedRoom satisfies z.infer<typeof roomSchema.api.update.output>,
  );
};

export const deleteRoom = async (req: Request, res: Response) => {
  assert(req.session);

  const roomId = roomSchema.api.delete.input.params.parse(req.params).id;

  await RoomService.delete(roomId, req.session.user.id);

  return res.sendStatus(204);
};

export const getRoomUsers = async (req: Request, res: Response) => {
  const roomId = roomSchema.api.getUsers.input.params.parse(req.params).id;

  const users = await RoomService.getUsers(roomId);

  return res.json(
    users satisfies z.infer<typeof roomSchema.api.getUsers.output>,
  );
};

export const getRoomState = async (req: Request, res: Response) => {
  const roomId = roomSchema.api.getState.input.params.parse(req.params).id;

  const state = await RoomService.getState(roomId);

  return res.json(
    state satisfies z.infer<typeof roomSchema.api.getState.output>,
  );
};

const socketsRoom = new Map<WebSocket, string>();

const sendRefusal = (
  socket: WebSocket,
  event: z.infer<typeof roomSchema.gateway.error.sub>["payload"]["event"],
  roomId: string,
  error: KnownError,
) => {
  socket.send(
    JSON.stringify({
      id: "room:error",
      payload: { event, roomId, error: error.message },
    } satisfies z.infer<typeof roomSchema.gateway.error.sub>),
  );
};

const sendState = async (socket: WebSocket, roomId: string) => {
  socket.send(
    JSON.stringify({
      id: "room:state",
      payload: await RoomService.getState(roomId),
    } satisfies z.infer<typeof roomSchema.gateway.state.sub>),
  );
};

export const handleRoomGatewayEvent: GatewayHandler = {
  incomingMessage: async (socket, { id, payload }, userId) => {
    switch (id) {
      case "room:join": {
        // Throws NOT_FOUND for a deleted or unknown room
        try {
          await RoomService.get(payload.roomId);
        } catch (error) {
          if (error instanceof KnownError) {
            sendRefusal(socket, id, payload.roomId, error);
            return;
          }
          throw error;
        }

        GatewayService.getInstance().subscribe(
          socket,
          roomSchema.gatewayPubSubChannel(payload.roomId),
        );

        await RoomService.join(userId, payload.roomId);

        socketsRoom.set(socket, payload.roomId);

        await sendState(socket, payload.roomId);

        break;
      }

      case "room:leave": {
        const roomId = socketsRoom.get(socket);
        if (!roomId) return;

        socketsRoom.delete(socket);
        GatewayService.getInstance().unsubscribe(
          socket,
          roomSchema.gatewayPubSubChannel(roomId),
        );

        await RoomService.leave(userId, roomId);
        break;
      }

      case "room:message": {
        const roomId = socketsRoom.get(socket);
        if (!roomId) return;

        await RoomService.sendMessage(
          roomId,
          userId,
          payload.content,
          payload.nonce,
        );
        break;
      }

      case "room:state": {
        const roomId = socketsRoom.get(socket);
        if (!roomId) return;

        try {
          await RoomService.updateState(roomId, payload, userId);
        } catch (error) {
          if (error instanceof KnownError) {
            sendRefusal(socket, id, roomId, error);

            // The client already shows its own change
            await sendState(socket, roomId);
            return;
          }
          throw error;
        }
        break;
      }
    }
  },
  onWsOpen: (socket: WebSocket) => {
    GatewayService.getInstance().subscribe(
      socket,
      roomSchema.gatewayListPubSubChannel(),
    );
  },
  onWsClose: async (socket: WebSocket, userId: string) => {
    const roomId = socketsRoom.get(socket);
    if (!roomId) return;

    await RoomService.leave(userId, roomId);
    socketsRoom.delete(socket);
  },
};
