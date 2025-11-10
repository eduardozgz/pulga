import { useEffect, useRef, useState } from "react";
import { Avatar } from "@mui/material";

import { cn } from "~/lib/cn";
import { useGateway } from "~/lib/gateway/gateway";
import { getUserColor } from "~/lib/getUserColor";

interface ChatProps {
  className?: string;
  compact?: boolean;
  disableColor?: boolean;
}

export default function Chat({ className, compact, disableColor }: ChatProps) {
  const { roomManager } = useGateway();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);

  // Check if user is scrolled to bottom
  const checkIfScrolledToBottom = () => {
    if (!messagesContainerRef.current) return false;
    const { scrollTop, scrollHeight, clientHeight } =
      messagesContainerRef.current;
    return Math.abs(scrollHeight - scrollTop - clientHeight) < 50;
  };

  // Scroll to bottom when new messages arrive if already at bottom
  useEffect(() => {
    if (shouldAutoScroll && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [roomManager.logs, shouldAutoScroll]);

  const handleScroll = () => {
    setShouldAutoScroll(checkIfScrolledToBottom());
  };

  return (
    <div
      ref={messagesContainerRef}
      onScroll={handleScroll}
      className={cn("max-w-full flex-1 overflow-y-auto px-4 py-3", className)}
    >
      <div className={cn("flex flex-col", compact ? "gap-1" : "gap-5")}>
        {roomManager.logs.map((message) => (
          <div key={message.nonce} className="flex flex-col gap-1">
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
                    "flex text-sm whitespace-pre-wrap",
                    compact ? "flex-row" : "flex-col",
                  )}
                >
                  <span
                    className={cn(
                      "font-semibold",
                      disableColor && "text-primary",
                    )}
                    style={{
                      color: disableColor
                        ? "currentColor"
                        : getUserColor(message.payload.user.id),
                    }}
                  >
                    {message.payload.user.name}
                  </span>
                  {compact && ": "}
                  <div className="text-wrap break-all text-text-primary">
                    {message.payload.content}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-xs text-text-secondary italic">
                {message.id === "room:join"
                  ? `${message.payload.user.name} joined the room`
                  : `${message.payload.user.name} left the room`}
              </div>
            )}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>
    </div>
  );
}
