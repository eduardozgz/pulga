import { useState } from "react";
import { Fade } from "@mui/material";
import { useTranslation } from "react-i18next";

import { usePlayerContext } from "~/components/player/player-context";
import { cn } from "~/lib/cn";
import { useGateway } from "~/lib/gateway/gateway";
import Chat from "./Chat";

export default function PlayerChat({ disable }: { disable?: boolean }) {
  const { roomManager } = useGateway();
  const { showControls, playing } = usePlayerContext();
  const [message, setMessage] = useState("");
  const [inputFocused, setInputFocused] = useState(false);
  const { t } = useTranslation();

  const handleSendMessage = () => {
    if (message.trim()) {
      roomManager.sendMessage(message);
      setMessage("");
    }
  };

  if (disable) return null;

  const showFullChat = showControls || !playing || inputFocused;

  return (
    <div className="flex max-h-[calc(100vh-200px)] w-[400px] flex-col overflow-hidden">
      <Chat
        className={cn("scrollbar-hide p-3")}
        showFullHistory={showFullChat}
        compact
      />
      <Fade in={showFullChat}>
        <div className="w-full">
          <input
            type="text"
            className="w-full rounded-lg border-none bg-white/10 p-3 text-sm outline-none placeholder:text-text-secondary focus-within:bg-white/20 hover:bg-white/20"
            onFocus={() => setInputFocused(true)}
            onBlur={() => setInputFocused(false)}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            placeholder={t("page.rooms.room.chat.placeholder")}
          />
        </div>
      </Fade>
    </div>
  );
}
