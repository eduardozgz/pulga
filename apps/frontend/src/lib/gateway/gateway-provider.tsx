import { useEffect, useMemo } from "react";
import useWebSocket from "react-use-websocket-lite";

import { gatewayEventSchemaPub } from "@app/common/schemas/geteway";
import { roomSchema } from "@app/common/schemas/room";

import { env } from "~/env";
import { showError } from "../showError";
import { GatewayContext } from "./gateway";
import { useRoomManager } from "./use-room-manager";

export default function GatewayProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const roomManager = useRoomManager();

  const url = useMemo(() => {
    const url = new URL(env.VITE_BACKEND_BASE_URL);

    if (url.protocol === "https:") {
      url.protocol = "wss:";
    } else {
      url.protocol = "ws:";
    }

    return url.toString();
  }, []);

  const { sendMessage } = useWebSocket({
    url,
    shouldReconnect: true,
    reconnectInterval: 1000,
    maxReconnectAttempts: 10,
    onError: (error: unknown) => {
      showError(error);
    },
    onMessage: (event: MessageEvent<string>) => {
      const data = gatewayEventSchemaPub.parse(JSON.parse(event.data));

      if (data.id.startsWith(roomSchema.GATEWAY_EVENT_ID_PREFIX)) {
        roomManager._handleMessage(event);
      }
    },
  });

  useEffect(() => {
    roomManager._setSendMessage(sendMessage);
  }, [sendMessage, roomManager]);

  const value = useMemo(
    () => ({
      roomManager,
    }),
    [roomManager],
  );
  return (
    <GatewayContext.Provider value={value}>{children}</GatewayContext.Provider>
  );
}
