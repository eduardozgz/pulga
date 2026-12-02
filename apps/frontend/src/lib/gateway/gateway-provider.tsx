import { useEffect, useMemo, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import useWebSocket, { ReadyState } from "react-use-websocket-lite";

import { gatewayEventSchemaSub } from "@app/common/schemas/geteway";
import { roomSchema } from "@app/common/schemas/room";

import { env } from "~/env";
import { api } from "../api";
import { showError } from "../showError";
import { GatewayContext } from "./gateway";
import { useRoomManager } from "./use-room-manager";

export default function GatewayProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const roomManager = useRoomManager();
  const queryClient = useQueryClient();

  const url = useMemo(() => {
    const url = new URL(env.VITE_BACKEND_BASE_URL);

    if (url.protocol === "https:") {
      url.protocol = "wss:";
    } else {
      url.protocol = "ws:";
    }

    return url.toString();
  }, []);

  const { sendMessage, readyState } = useWebSocket({
    url,
    shouldReconnect: true,
    reconnectInterval: 1000,
    maxReconnectAttempts: 10,
    onError: (error: unknown) => {
      showError(error);
    },
    onMessage: (event: MessageEvent<string>) => {
      const data = gatewayEventSchemaSub.parse(JSON.parse(event.data));

      if (data.id === "rooms:stale-data") {
        void queryClient.invalidateQueries({
          queryKey: api.rooms.getMany.queryKey({}),
        });
      } else if (data.id.startsWith(roomSchema.GATEWAY_EVENT_ID_PREFIX)) {
        roomManager._handleMessage(data);
      }
    },
  });

  // A closed socket misses list events, so refetch the list on reconnect.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (readyState !== ReadyState.OPEN) return;

    if (wasOpen.current) {
      void queryClient.invalidateQueries({
        queryKey: api.rooms.getMany.queryKey({}),
      });
    }
    wasOpen.current = true;
  }, [readyState, queryClient]);

  useEffect(() => {
    roomManager._setSendMessage(() => sendMessage);
  }, [sendMessage, roomManager]);

  // When closing the page, leave the room
  useEffect(() => {
    const onBeforeUnload = () => {
      roomManager.leave();
    };

    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo(
    () => ({
      readyState,
      roomManager,
    }),
    [roomManager, readyState],
  );
  return (
    <GatewayContext.Provider value={value}>{children}</GatewayContext.Provider>
  );
}
