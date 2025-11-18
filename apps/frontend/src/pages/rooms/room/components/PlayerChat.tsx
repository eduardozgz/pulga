import { useTranslation } from "react-i18next";

import { usePlayerContext } from "~/components/player/player-context";
import { cn } from "~/lib/cn";
import { useChatInputState } from "../lib/chat-input-state";
import Chat from "./Chat";

export default function PlayerChat({ disable }: { disable?: boolean }) {
  const { showControls, playing } = usePlayerContext();
  const { setInputRef, inputFocused } = useChatInputState();
  const { t } = useTranslation();

  if (disable) return null;

  const showFullChat = showControls || !playing || inputFocused;

  return (
    <div className="flex max-h-[calc(100vh-200px)] w-[400px] flex-col overflow-hidden">
      <Chat
        className={cn("scrollbar-hide p-3")}
        showFullHistory={showFullChat}
        compact
      />
      <div
        className="w-full transition-opacity duration-300"
        style={{ opacity: showFullChat ? 1 : 0 }}
      >
        <input
          type="text"
          className="w-full rounded-lg border-none bg-white/10 p-3 text-sm outline-none placeholder:text-text-secondary focus-within:bg-white/20 hover:bg-white/20"
          ref={setInputRef}
          placeholder={t("page.rooms.room.chat.placeholder")}
        />
      </div>
    </div>
  );
}
