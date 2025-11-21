import { createContext, useContext } from "react";

export interface ChatSettings {
  // Container
  backgroundColor: string;
  backgroundOpacity: number;

  // Text
  fontSize: number; // in rem
  messageGap: number; // in px - gap between messages
}

export interface ChatSettingsContextValue {
  settings: ChatSettings;
  updateSetting: <K extends keyof ChatSettings>(
    key: K,
    value: ChatSettings[K],
  ) => void;
  resetSettings: () => void;
}

export const defaultChatSettings: ChatSettings = {
  backgroundColor: "#000000",
  backgroundOpacity: 0,
  fontSize: 0.875,
  messageGap: 2,
};

export const ChatSettingsContext =
  createContext<ChatSettingsContextValue | null>(null);

export const useChatSettings = () => {
  const context = useContext(ChatSettingsContext);
  if (!context) {
    throw new Error(
      "useChatSettings must be used within a ChatSettingsProvider",
    );
  }
  return context;
};
