import { useEffect, useMemo, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import useWebSocket, { ReadyState } from "react-use-websocket-lite";

import { hasPermission, Permission } from "@app/common/permissions";
import {
  gatewayEventSchemaSub,
  gatewayRefusedCloseCodes,
} from "@app/common/schemas/geteway";
import { roomSchema } from "@app/common/schemas/room";

import { env } from "~/env";
import { api } from "../api";
import { authClient } from "../auth";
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

  // The server refuses a user that is not signed in or not activated, so
  // connect only for the others. It connects when the session changes.
  const { data: session } = authClient.useSession();
  const canConnect =
    !!session && hasPermission(session.user.permissions, Permission.BASIC);

  const { sendMessage, readyState } = useWebSocket({
    url,
    connect: canConnect,
    // A refused connection opens and then closes, and the open resets the
    // count of attempts. So stop on the close codes of a refusal.
    shouldReconnect: (event) =>
      !Object.values(gatewayRefusedCloseCodes).includes(event.code),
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
        void queryClient.invalidateQueries({
          queryKey: api.rooms.getUsers.queryKey(data.payload.roomId),
        });
        void queryClient.invalidateQueries({
          queryKey: api.rooms.getState.queryKey(data.payload.roomId),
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
