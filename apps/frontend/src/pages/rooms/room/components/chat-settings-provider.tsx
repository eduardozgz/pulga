import type { ReactNode } from "react";
import { useCallback } from "react";
import { useLocalStorage } from "usehooks-ts";

import type { ChatSettings } from "./chat-settings-context";
import {
  ChatSettingsContext,
  defaultChatSettings,
} from "./chat-settings-context";

interface ChatSettingsProviderProps {
  children: ReactNode;
}

export function ChatSettingsProvider({ children }: ChatSettingsProviderProps) {
  const [settings, setSettings] = useLocalStorage<ChatSettings>(
    "chatSettings",
    defaultChatSettings,
  );

  const updateSetting = useCallback(
    <K extends keyof ChatSettings>(key: K, value: ChatSettings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    [setSettings],
  );

  const resetSettings = useCallback(() => {
    setSettings(defaultChatSettings);
  }, [setSettings]);

  return (
    <ChatSettingsContext.Provider
      value={{
        settings,
        updateSetting,
        resetSettings,
      }}
    >
      {children}
    </ChatSettingsContext.Provider>
  );
}
