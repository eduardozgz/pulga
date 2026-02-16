import type { ReactNode } from "react";
import { useCallback, useEffect, useRef } from "react";

import { NavigationBlockerContext } from "./NavigationBlockerContext";

interface Blocker {
  message: string;
  onBlocked?: () => void;
}

export function NavigationBlockerProvider({
  children,
}: {
  children: ReactNode;
}) {
  const blockersRef = useRef<Map<string, Blocker>>(new Map());

  const register = useCallback(
    (id: string, message: string, onBlocked?: () => void) => {
      blockersRef.current.set(id, { message, onBlocked });
    },
    [],
  );

  const unregister = useCallback((id: string) => {
    blockersRef.current.delete(id);
  }, []);

  const showPrompt = useCallback(() => {
    const first = blockersRef.current.values().next();
    if (first.done) return true;
    if (window.confirm(first.value.message)) return true;
    for (const blocker of blockersRef.current.values()) {
      blocker.onBlocked?.();
    }
    return false;
  }, []);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      const first = blockersRef.current.values().next();
      if (first.done) return;
      e.preventDefault();
      return (e.returnValue = first.value.message);
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, []);

  return (
    <NavigationBlockerContext value={{ register, unregister, showPrompt }}>
      {children}
    </NavigationBlockerContext>
  );
}
