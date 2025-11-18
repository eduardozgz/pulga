import { createContext, useContext } from "react";

export const ChatInputStateContext = createContext<{
  setInputRef: (node: HTMLInputElement | null) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  submitMessage: () => void;
  inputFocused: boolean;
} | null>(null);

export const useChatInputState = () => {
  const context = useContext(ChatInputStateContext);
  if (!context) {
    throw new Error(
      "useChatInputState must be used within a ChatInputStateProvider",
    );
  }
  return context;
};
