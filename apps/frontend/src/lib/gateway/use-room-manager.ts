import type { z } from "zod/v4";
import { useCallback, useMemo, useState } from "react";

import type {
  gatewayEventSchemaPub,
  GatewayEventSub,
} from "@app/common/schemas/geteway";
import type { roomSchema, stateObjectSchema } from "@app/common/schemas/room";

import { authClient } from "../auth";

export type RoomLog = (
  | z.infer<typeof roomSchema.gateway.join.sub>
  | z.infer<typeof roomSchema.gateway.leave.sub>
  | z.infer<typeof roomSchema.gateway.message.sub>
) & { nonce: string };

export const useRoomManager = () => {
  const [_sendMessage, _setSendMessage] = useState<(message: string) => void>(
    () => () => void 0,
  );

  const { data: sessionData } = authClient.useSession();

  const [roomId, setRoomId] = useState<string | null>(null);
  const [state, setState] = useState<z.infer<typeof stateObjectSchema>>({
    onWaitingRoom: true,
    playing: false,
    timestamp: 0,
    timestampIssueDate: new Date(),
  });
  const [users, setUsers] = useState<{ id: string; name: string }[]>([]);

  const [logs, setLogs] = useState<RoomLog[]>([]);

  const _handleMessage = useCallback((data: GatewayEventSub) => {
    const eventNonce = crypto.randomUUID();
    if (data.id.startsWith("room:")) {
      switch (data.id) {
        case "room:state":
          setState(data.payload);
          break;
        case "room:message":
          setLogs((prev) => {
            return prev.some(
              (log) =>
                log.id === "room:message" &&
                log.payload.nonce === data.payload.nonce,
            )
              ? prev
              : [...prev, { ...data, nonce: eventNonce }];
          });
          break;
        case "room:users":
          setUsers(data.payload);
          break;
        case "room:join":
          setLogs((prev) => [...prev, { ...data, nonce: eventNonce }]);
          break;
        case "room:leave":
          setLogs((prev) => [...prev, { ...data, nonce: eventNonce }]);
          break;
      }
    }
  }, []);

  const sendToGateway = useCallback(
    (message: z.infer<typeof gatewayEventSchemaPub>) => {
      _sendMessage(JSON.stringify(message));
    },
    [_sendMessage],
  );

  const join = useCallback(
    (roomId: string) => {
      setRoomId(roomId);
      sendToGateway({ id: "room:join", payload: { roomId } });
    },
    [sendToGateway],
  );

  const leave = useCallback(() => {
    sendToGateway({ id: "room:leave", payload: undefined });
    setRoomId(null);
    setUsers([]);
    setLogs([]);
    setState({
      onWaitingRoom: true,
      playing: false,
      timestamp: 0,
      timestampIssueDate: new Date(),
    });
  }, [sendToGateway]);

  const sendMessage = useCallback(
    (content: string) => {
      if (!sessionData?.user) {
        throw new Error("Unexpectedly missing session");
      }

      const nonce = crypto.randomUUID();
      setLogs((prev) => [
        ...prev,
        {
          nonce,
          id: "room:message",
          payload: {
            nonce,
            user: {
              id: sessionData.user.id,
              name: sessionData.user.name,
              image: sessionData.user.image ?? null,
            },
            content,
          },
        },
      ]);

      sendToGateway({
        id: "room:message",
        payload: { nonce, content },
      });
    },
    [sendToGateway, sessionData],
  );

  const returnValue = useMemo(
    () => ({
      roomId,
      join,
      leave,
      sendMessage,
      state,
      logs,
      users,
      _handleMessage,
      _setSendMessage,
    }),
    [
      roomId,
      join,
      leave,
      sendMessage,
      state,
      logs,
      users,
      _handleMessage,
      _setSendMessage,
    ],
  );

  return returnValue;
};
