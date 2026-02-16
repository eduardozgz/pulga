import { createContext, useContext, useRef } from "react";

interface NavigationBlockerContextValue {
  register: (id: string, message: string, onBlocked?: () => void) => void;
  unregister: (id: string) => void;
  showPrompt: () => boolean;
}

export const NavigationBlockerContext =
  createContext<NavigationBlockerContextValue | null>(null);

let nextId = 0;

export function useBlockerId() {
  const idRef = useRef<string>(undefined);
  idRef.current ??= `blocker-${String(nextId++)}`;
  return idRef.current;
}

export function useNavigationBlocker() {
  const context = useContext(NavigationBlockerContext);
  if (!context) {
    throw new Error(
      "useNavigationBlocker must be used within a NavigationBlockerProvider",
    );
  }
  return context;
}
