import { useEffect, useRef, useState } from "react";
import { Avatar } from "@mui/material";

import type { RoomLog } from "~/lib/gateway/use-room-manager";
import { cn } from "~/lib/cn";
import { useGateway } from "~/lib/gateway/gateway";
import { getUserColor } from "~/lib/getUserColor";
import { useSet } from "~/lib/hooks/useSet";

export const ChatItem = ({
  message,
  compact,
  disableColor,
  opacity = 1,
  backgroundColor,
  fontSize,
}: {
  message: RoomLog;
  compact?: boolean;
  disableColor?: boolean;
  opacity?: number;
  backgroundColor?: string;
  fontSize?: number;
}) => (
  <div
    key={message.nonce}
    className="flex flex-col gap-1 transition-opacity duration-300"
    style={{
      opacity,
      backgroundColor:
        backgroundColor && opacity > 0 ? backgroundColor : undefined,
      fontSize: fontSize ? `${fontSize}rem` : undefined,
    }}
  >
    {message.id === "room:message" ? (
      <div className={cn("flex gap-3", compact ? "gap-1" : "gap-3")}>
        {!compact && (
          <Avatar
            src={message.payload.user.image ?? undefined}
            alt=""
            className="h-10 w-10"
          >
            {message.payload.user.name.charAt(0).toUpperCase()}
          </Avatar>
        )}
        <div
          className={cn(
            "flex whitespace-pre-wrap",
            compact ? "flex-row" : "flex-col",
          )}
        >
          <span
            className={cn("font-semibold", disableColor && "text-primary")}
            style={{
              color: disableColor
                ? "currentColor"
                : getUserColor(message.payload.user.id),
              fontSize: "inherit",
            }}
          >
            {message.payload.user.name}
          </span>
          {compact && ": "}
          <div
            className="text-wrap break-all text-text-primary"
            style={{ fontSize: "inherit" }}
          >
            {message.payload.content}
          </div>
        </div>
      </div>
    ) : (
      <div className="text-text-secondary italic">
        {message.id === "room:join"
          ? `${message.payload.user.name} joined the room`
          : `${message.payload.user.name} left the room`}
      </div>
    )}
  </div>
);

interface ChatProps {
  className?: string;
  compact?: boolean;
  disableColor?: boolean;
  showFullHistory?: boolean;
  messageBackgroundColor?: string;
  messageGap?: number;
  fontSize?: number;
}

export default function Chat({
  className,
  compact,
  disableColor,
  showFullHistory = true,
  messageBackgroundColor,
  messageGap,
  fontSize,
}: ChatProps) {
  const { roomManager } = useGateway();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);
  const [newMessageNonces, newMessageNoncesActions] = useSet<string>();
  const lastSeenNonce = useRef(
    roomManager.logs[roomManager.logs.length - 1]?.nonce,
  );

  useEffect(() => {
    const logs = roomManager.logs;

    // The list is capped, so its length cannot tell which messages are new
    const lastSeenIndex = logs.findIndex(
      (log) => log.nonce === lastSeenNonce.current,
    );

    // Check if new messages were added
    if (lastSeenIndex < logs.length - 1) {
      const newMessages = logs.slice(lastSeenIndex + 1);

      newMessages.forEach((msg) => {
        newMessageNoncesActions.add(msg.nonce);

        // Calculate timeout based on message content length
        const contentLength =
          msg.id === "room:message" ? msg.payload.content.length : 50;
        const timeout = Math.min(
          Math.max(3000 + contentLength * 50, 2000),
          10000,
        );

        setTimeout(() => {
          newMessageNoncesActions.remove(msg.nonce);
        }, timeout);
      });
    }

    lastSeenNonce.current = logs[logs.length - 1]?.nonce;
  }, [newMessageNoncesActions, roomManager.logs]);

  // Check if user is scrolled to bottom
  const checkIfScrolledToBottom = () => {
    if (!messagesContainerRef.current) return false;
    const { scrollTop, scrollHeight, clientHeight } =
      messagesContainerRef.current;
    return Math.abs(scrollHeight - scrollTop - clientHeight) < 50;
  };

  // Scroll to bottom when new messages arrive if already at bottom
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!shouldAutoScroll || !container || !messagesEndRef.current) return;

    // With many fast messages the animation cannot follow. Jump when the
    // bottom is more than one screen away.
    const distance =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    messagesEndRef.current.scrollIntoView({
      behavior: distance > container.clientHeight ? "auto" : "smooth",
    });
  }, [roomManager.logs, shouldAutoScroll]);

  // The scroll animation of a new message sends scroll events too, with a
  // position above the bottom. So only a scroll that the user started can
  // turn the auto scroll off.
  const userScrollUntil = useRef(0);
  const markUserScroll = () => {
    userScrollUntil.current = Date.now() + 250;
  };

  const handleScroll = () => {
    if (Date.now() > userScrollUntil.current) return;
    setShouldAutoScroll(checkIfScrolledToBottom());
  };

  // When any scroll ends at the bottom, the auto scroll is on again. This
  // covers a scroll that continues by itself after the finger left the screen.
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    const handleScrollEnd = () => {
      if (checkIfScrolledToBottom()) setShouldAutoScroll(true);
    };
    container.addEventListener("scrollend", handleScrollEnd);
    return () => container.removeEventListener("scrollend", handleScrollEnd);
  }, []);

  // Calculate opacity for each message
  const getMessageOpacity = (messageNonce: string) => {
    if (showFullHistory) return 1;
    return newMessageNonces.has(messageNonce) ? 1 : 0;
  };

  return (
    <div
      ref={messagesContainerRef}
      onScroll={handleScroll}
      onWheel={markUserScroll}
      onTouchMove={markUserScroll}
      onPointerDown={markUserScroll}
      onPointerMove={(e) => e.buttons && markUserScroll()}
      onKeyDown={markUserScroll}
      className={cn("max-w-full flex-1 overflow-y-auto px-4 py-3", className)}
    >
      <div
        className="flex flex-col"
        style={{
          gap:
            messageGap !== undefined
              ? `${messageGap}px`
              : compact
                ? "4px"
                : "20px",
        }}
      >
        {roomManager.logs.map((message) => (
          <ChatItem
            key={message.nonce}
            message={message}
            compact={compact}
            disableColor={disableColor}
            opacity={getMessageOpacity(message.nonce)}
            backgroundColor={messageBackgroundColor}
            fontSize={fontSize}
          />
        ))}
        <div ref={messagesEndRef} />
      </div>
    </div>
  );
}
