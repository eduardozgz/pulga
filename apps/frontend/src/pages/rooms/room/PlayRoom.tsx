import { useCallback, useMemo, useState } from "react";
import {
  ChatBubbleOutline as ChatBubbleOutlineIcon,
  Chat as ChatIcon,
  SpeakerNotesOff as SpeakerNotesOffIcon,
} from "@mui/icons-material";
import { IconButton, Tooltip } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import type { Room } from "@app/common/schemas/room";
import { getStatePosition } from "@app/common/schemas/room";

import type { SettingsMenuItem } from "~/components/player";
import Player from "~/components/player";
import { api } from "~/lib/api";
import { useGateway } from "~/lib/gateway/gateway";
import { getPlaylistUrl } from "~/lib/getPlaylistUrl";
import { useAssertedSession } from "~/lib/useAssertedSession";
import { ChatSettingsProvider } from "./components/chat-settings-provider";
import { ChatSettings } from "./components/ChatSettings";
import PlayerChat from "./components/PlayerChat";

const NOT_READY_REFETCH_MS = 5000;

export default function PlayRoom({
  room,
  className,
  topSlot,
  poster,
}: {
  room: Room;
  className?: string;
  topSlot?: React.ReactNode;
  poster?: React.ReactNode;
}) {
  const { t } = useTranslation();
  const { roomManager } = useGateway();
  const session = useAssertedSession();
  const [disableChat, setDisableChat] = useState(false);

  // Get transcodings for the movie
  const transcodingsQuery = useQuery({
    ...api.transcoding.get.queryOptions(room.movieId ?? ""),
    enabled: !!room.movieId,
    refetchInterval: (query) =>
      room.movieId &&
      query.state.data &&
      !getPlaylistUrl(room.movieId, query.state.data)
        ? NOT_READY_REFETCH_MS
        : false,
  });

  // Check permissions
  const isOwner = room.ownerId === session.user.id;
  const canModifyPlaying = isOwner || room.anyoneCanModify.playing;
  const canModifyTimestamp = isOwner || room.anyoneCanModify.timestamp;

  // Generate HLS URL
  const hlsUrl = useMemo(() => {
    if (!room.movieId || !transcodingsQuery.data) return null;

    return getPlaylistUrl(room.movieId, transcodingsQuery.data);
  }, [room, transcodingsQuery.data]);
  const notReady = !!transcodingsQuery.data && !hlsUrl;

  // Calculate actual timestamp based on when it was issued.
  // A movie change can keep timestamp 0 and change only the issue date.
  const issueTime = new Date(roomManager.state.timestampIssueDate).getTime();
  const actualTimestamp = useMemo(
    () => getStatePosition(roomManager.state),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [roomManager.state.timestamp, issueTime, hlsUrl],
  );

  const syncPosition = useCallback(
    () => getStatePosition(roomManager.state),
    [roomManager.state],
  );

  const handlePlayingChange = useCallback(
    (playing: boolean) => {
      // The player also reports the play/pause that the room state caused
      if (!canModifyPlaying || playing === roomManager.state.playing) return;

      // Store the position at the moment of the change, so that a paused
      // room and a later resume stay in sync for everyone
      const now = new Date();
      roomManager.setState({
        playing,
        timestamp: getStatePosition(roomManager.state, now),
        timestampIssueDate: now,
      });
    },
    [canModifyPlaying, roomManager],
  );

  const handleTimestampChange = useCallback(
    (timestamp: number) => {
      if (!canModifyTimestamp) return;

      roomManager.setState({ timestamp, timestampIssueDate: new Date() });
    },
    [canModifyTimestamp, roomManager],
  );
  // Handle video ended
  const handleEnded = useCallback(() => {
    if (!isOwner) return;

    roomManager.setState({
      onWaitingRoom: true,
      playing: false,
      timestamp: 0,
      timestampIssueDate: new Date(),
    });
  }, [isOwner, roomManager]);

  // Define chat settings menu item
  const chatSettingsMenuItem: SettingsMenuItem = useMemo(
    () => ({
      id: "chat",
      icon: <ChatBubbleOutlineIcon />,
      label: t("page.rooms.room.chat.settings.title"),
      slot: () => <ChatSettings />,
    }),
    [t],
  );

  return (
    <ChatSettingsProvider>
      <div className={className}>
        <Player
          className="grow"
          src={hlsUrl ?? ""}
          loading={!hlsUrl}
          loadingMessage={
            notReady ? t("page.movies.watch.noTranscodings") : undefined
          }
          timestamp={actualTimestamp}
          syncPosition={syncPosition}
          playing={roomManager.state.playing}
          disablePlayingChange={!canModifyPlaying}
          disableTimestampChange={!canModifyTimestamp}
          onPlayingChange={handlePlayingChange}
          onTimestampChange={handleTimestampChange}
          onEnded={handleEnded}
          topSlot={topSlot}
          poster={poster}
          bottomRightActions={
            <Tooltip
              title={
                disableChat
                  ? t("page.rooms.room.chat.enable")
                  : t("page.rooms.room.chat.disable")
              }
              slotProps={{
                popper: {
                  container: () => document.fullscreenElement ?? document.body,
                },
              }}
            >
              <IconButton onClick={() => setDisableChat(!disableChat)}>
                {disableChat ? <SpeakerNotesOffIcon /> : <ChatIcon />}
              </IconButton>
            </Tooltip>
          }
          bottomLeftSlot={<PlayerChat disable={disableChat} />}
          settingsMenuItems={[chatSettingsMenuItem]}
        />
      </div>
    </ChatSettingsProvider>
  );
}
