import { useTranslation } from "react-i18next";

import { usePlayerContext } from "~/components/player/player-context";
import { hexToRgba } from "~/components/player/utils";
import { cn } from "~/lib/cn";
import { useChatInputState } from "../lib/chat-input-state";
import Chat from "./Chat";
import { useChatSettings } from "./chat-settings-context";

export default function PlayerChat({ disable }: { disable?: boolean }) {
  const { showControls, playing } = usePlayerContext();
  const { setInputRef, inputFocused } = useChatInputState();
  const { settings } = useChatSettings();
  const { t } = useTranslation();

  if (disable) return null;

  const showFullChat = showControls || !playing || inputFocused;

  const backgroundColor = hexToRgba(
    settings.backgroundColor,
    settings.backgroundOpacity,
  );

  // When controls are shown, apply background to container
  // When controls are hidden, apply background to individual messages
  const containerBackgroundColor = showFullChat ? backgroundColor : undefined;
  const messageBackgroundColor = showFullChat ? undefined : backgroundColor;

  return (
    <div
      className="flex max-h-[calc(100vh-200px)] w-[400px] flex-col gap-3 overflow-hidden p-3"
      style={{
        backgroundColor: containerBackgroundColor,
      }}
    >
      <Chat
        className={cn("scrollbar-hide")}
        showFullHistory={showFullChat}
        messageBackgroundColor={messageBackgroundColor}
        messageGap={settings.messageGap}
        fontSize={settings.fontSize}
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
