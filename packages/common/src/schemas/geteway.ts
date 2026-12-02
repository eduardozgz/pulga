import { z } from "zod/v4";

import { roomSchema } from "./room";

export const gatewayEventSchemaPub = z.discriminatedUnion("id", [
  roomSchema.gateway.join.pub,
  roomSchema.gateway.leave.pub,
  roomSchema.gateway.message.pub,
  roomSchema.gateway.state.pub,
]);

export type GatewayEventPub = z.infer<typeof gatewayEventSchemaPub>;

export const gatewayEventSchemaSub = z.discriminatedUnion("id", [
  roomSchema.gateway.join.sub,
  roomSchema.gateway.leave.sub,
  roomSchema.gateway.message.sub,
  roomSchema.gateway.state.sub,
  roomSchema.gateway.users.sub,
  roomSchema.gateway.staleData.sub,
  roomSchema.gateway.delete.sub,
  roomSchema.gateway.listStaleData.sub,
]);

export type GatewayEventSub = z.infer<typeof gatewayEventSchemaSub>;
