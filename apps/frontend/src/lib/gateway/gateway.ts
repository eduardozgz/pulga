import type { ReadyState } from "react-use-websocket-lite";
import { createContext, useContext } from "react";

import type { useRoomManager } from "./use-room-manager";

export const GatewayContext = createContext<
  | { roomManager: ReturnType<typeof useRoomManager>; readyState: ReadyState }
  | undefined
>(undefined);

export const useGateway = () => {
  const gateway = useContext(GatewayContext);

  if (!gateway) {
    throw new Error(
      "Gateway not found, did you forget to wrap your app in <GatewayProvider>?",
    );
  }

  return gateway;
};
