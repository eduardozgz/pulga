import type { z } from "zod/v4";
import { useCallback, useMemo, useState } from "react";

import type { gatewayEventSchemaPub } from "@app/common/schemas/geteway";
import type {
  messageObjectSchema,
  stateObjectSchema,
} from "@app/common/schemas/room";
import { gatewayEventSchemaSub } from "@app/common/schemas/geteway";

export const useRoomManager = () => {
  const [_sendMessage, _setSendMessage] = useState<(message: string) => void>(
    () => void 0,
  );

  const [roomId, setRoomId] = useState<string | null>(null);
  const [state, setState] = useState<z.infer<typeof stateObjectSchema>>({
    playing: false,
    timestamp: 0,
    timestampIssueDate: new Date(),
  });

  const [messages, setMessages] = useState<
    z.infer<typeof messageObjectSchema>[]
  >([]);

  const _handleMessage = useCallback((event: MessageEvent<string>) => {
    const data = gatewayEventSchemaSub.parse(JSON.parse(event.data));
    if (data.id.startsWith("room:")) {
      switch (data.id) {
        case "room:state":
          setState(data.payload);
          break;
        case "room:message":
          setMessages((prev) => [...prev, data.payload]);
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
      messages,
      _handleMessage,
      _setSendMessage,
    }),
    [
      roomId,
      join,
      leave,
      sendMessage,
      state,
      messages,
      _handleMessage,
      _setSendMessage,
    ],
  );

  return returnValue;
};
