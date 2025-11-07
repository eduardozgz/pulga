import assert from "node:assert";
import type { Request, Response } from "express";
import type { z } from "zod/v4";

import { roomSchema } from "@app/common/schemas/room";
import { RoomService } from "@app/services/room";

export const getRooms = async (req: Request, res: Response) => {
  const query = roomSchema.api.getMany.input.query.parse(req.query);

  const rooms = await RoomService.getRooms(query);

  return res.json(
    rooms satisfies z.infer<typeof roomSchema.api.getMany.output>,
  );
};

export const createRoom = async (req: Request, res: Response) => {
  assert(req.session);

  const roomData = roomSchema.api.create.input.body.parse(req.body);

  const room = await RoomService.createRoom({
    ...roomData,
    ownerId: req.session.user.id,
  });

  return res
    .status(201)
    .json(room satisfies z.infer<typeof roomSchema.api.create.output>);
};

export const getRoom = async (req: Request, res: Response) => {
  const roomId = roomSchema.api.get.input.params.parse(req.params).id;

  const room = await RoomService.getRoom(roomId);

  return res.json(room satisfies z.infer<typeof roomSchema.api.get.output>);
};

export const updateRoom = async (req: Request, res: Response) => {
  assert(req.session);

  const roomId = roomSchema.api.update.input.params.parse(req.params).id;
  const roomData = roomSchema.api.update.input.body.parse(req.body);

  const updatedRoom = await RoomService.updateRoom(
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

  await RoomService.deleteRoom(roomId, req.session.user.id);

  return res.sendStatus(204);
};
