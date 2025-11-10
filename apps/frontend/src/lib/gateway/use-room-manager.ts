import type { z } from "zod/v4";
import { useCallback, useMemo, useState } from "react";

import type {
  gatewayEventSchemaPub,
  GatewayEventSub,
} from "@app/common/schemas/geteway";
import type { roomSchema, stateObjectSchema } from "@app/common/schemas/room";

type RoomLog =
  | z.infer<typeof roomSchema.gateway.join.sub>
  | z.infer<typeof roomSchema.gateway.leave.sub>
  | z.infer<typeof roomSchema.gateway.message.sub>;

export const useRoomManager = () => {
  const [_sendMessage, _setSendMessage] = useState<(message: string) => void>(
    () => () => void 0,
  );

  const [roomId, setRoomId] = useState<string | null>(null);
  const [state, setState] = useState<z.infer<typeof stateObjectSchema>>({
    playing: false,
    timestamp: 0,
    timestampIssueDate: new Date(),
  });
  const [users, setUsers] = useState<{ id: string; name: string }[]>([]);

  const [logs, setLogs] = useState<RoomLog[]>([]);

  const _handleMessage = useCallback((data: GatewayEventSub) => {
    if (data.id.startsWith("room:")) {
      switch (data.id) {
        case "room:state":
          setState(data.payload);
          break;
        case "room:message":
          setLogs((prev) => [...prev, data]);
          break;
        case "room:users":
          setUsers(data.payload);
          break;
        case "room:join":
          setLogs((prev) => [...prev, data]);
          break;
        case "room:leave":
          setLogs((prev) => [...prev, data]);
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
    setRoomId(null);
    sendToGateway({ id: "room:leave", payload: undefined });
  }, [sendToGateway]);

  const sendMessage = useCallback(
    (nonce: string, content: string) => {
      sendToGateway({
        id: "room:message",
        payload: { nonce, content },
      });
    },
    [sendToGateway],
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
