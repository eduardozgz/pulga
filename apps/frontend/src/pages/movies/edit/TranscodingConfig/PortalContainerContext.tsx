/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext } from "react";

const PortalContainerCtx = createContext<HTMLElement | null>(null);

export const PortalContainerProvider = PortalContainerCtx.Provider;

export function usePortalContainer(): HTMLElement | null {
  return useContext(PortalContainerCtx);
}
