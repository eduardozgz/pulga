import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useGateway } from "~/lib/gateway/gateway";
import { ChatInputStateContext } from "./chat-input-state";

export const ChatInputStateProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const { roomManager } = useGateway();
  const valueRef = useRef<string>("");
  const [inputFocused, setInputFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const shouldFocusRef = useRef(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  const submitMessage = useCallback(() => {
    if (!inputRef.current) return;

    const value = valueRef.current.trim();

    if (value) {
      roomManager.sendMessage(value);
      valueRef.current = "";
      inputRef.current.value = "";
    }
  }, [roomManager]);

  // Track focus state changes
  useEffect(() => {
    shouldFocusRef.current = inputFocused;
  }, [inputFocused]);

  // Callback ref to track when the input element changes
  const setInputRef = useCallback(
    (node: HTMLInputElement | null) => {
      // Cleanup previous element
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }

      inputRef.current = node;

      if (!node) return;

      // Restore the value
      if (valueRef.current) {
        node.value = valueRef.current;
      }

      // Restore focus if it was focused before
      if (shouldFocusRef.current) {
        node.focus();
      }

      // Attach event listeners
      const handleFocus = () => setInputFocused(true);
      const handleBlur = () => setInputFocused(false);

      const handleInput = () => {
        valueRef.current = node.value;
      };

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey) {
          valueRef.current = node.value;
          submitMessage();
          e.preventDefault();
          inputRef.current?.blur();
          setInputFocused(false);
          shouldFocusRef.current = false;
        } else if (e.key === "Escape") {
          e.preventDefault();
          inputRef.current?.blur();
          shouldFocusRef.current = false;
          setInputFocused(false);
        }
      };

      node.addEventListener("focus", handleFocus);
      node.addEventListener("blur", handleBlur);
      node.addEventListener("input", handleInput);
      node.addEventListener("keydown", handleKeyDown);

      // Store cleanup function
      cleanupRef.current = () => {
        node.removeEventListener("focus", handleFocus);
        node.removeEventListener("blur", handleBlur);
        node.removeEventListener("input", handleInput);
        node.removeEventListener("keydown", handleKeyDown);
      };
    },
    [submitMessage],
  );

  // Listen for enter key to focus input
  useEffect(() => {
    if (!inputRef.current) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        !inputFocused &&
        e.key === "Enter" &&
        !(e.target instanceof HTMLInputElement)
      ) {
        e.preventDefault();
        inputRef.current?.focus();
        setInputFocused(true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [submitMessage, inputFocused]);

  const value = useMemo(
    () => ({
      submitMessage,
      inputFocused,
      setInputRef,
      inputRef,
    }),
    [submitMessage, inputFocused, setInputRef],
  );

  return (
    <ChatInputStateContext.Provider value={value}>
      {children}
    </ChatInputStateContext.Provider>
  );
};
