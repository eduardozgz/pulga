import { useCallback, useMemo, useState } from "react";
import {
  ChatBubbleOutline as ChatBubbleOutlineIcon,
  Chat as ChatIcon,
  SpeakerNotesOff as SpeakerNotesOffIcon,
} from "@mui/icons-material";
import { IconButton, Tooltip } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useTypedParams } from "react-router-typesafe-routes";

import { getStatePosition } from "@app/common/schemas/room";

import type { SettingsMenuItem } from "~/components/player";
import Player from "~/components/player";
import { api, rawApi } from "~/lib/api";
import { useGateway } from "~/lib/gateway/gateway";
import { useAssertedSession } from "~/lib/useAssertedSession";
import { routes } from "~/routes";
import { ChatSettingsProvider } from "./components/chat-settings-provider";
import { ChatSettings } from "./components/ChatSettings";
import PlayerChat from "./components/PlayerChat";

export default function PlayRoom({
  className,
  topSlot,
}: {
  className?: string;
  topSlot?: React.ReactNode;
}) {
  const { t } = useTranslation();
  const { id } = useTypedParams(routes.rooms.details);
  const { roomManager } = useGateway();
  const session = useAssertedSession();
  const [disableChat, setDisableChat] = useState(false);

  // Get room data
  const roomQuery = useQuery(api.rooms.get.queryOptions(id));
  const room = roomQuery.data;

  // Get transcodings for the movie
  const transcodingsQuery = useQuery({
    ...api.transcoding.get.queryOptions(room?.movieId ?? ""),
    enabled: !!room?.movieId,
  });

  // Check permissions
  const isOwner = room?.ownerId === session.user.id;
  const canModifyPlaying = isOwner || room?.anyoneCanModify.playing;
  const canModifyTimestamp = isOwner || room?.anyoneCanModify.timestamp;

  // Generate HLS URL
  const hlsUrl = useMemo(() => {
    if (!room?.movieId || !transcodingsQuery.data) return null;

    // Get ready transcodings
    const readyTranscodings = transcodingsQuery.data.filter((t) => t.ready);

    if (readyTranscodings.length === 0) return null;

    return rawApi.movies.generatePlaylistUrl(
      room.movieId,
      readyTranscodings.map((t) => t.id),
    );
  }, [room, transcodingsQuery.data]);

  // Calculate actual timestamp based on when it was issued.
  // A movie change can keep timestamp 0 and change only the issue date.
  const issueTime = new Date(roomManager.state.timestampIssueDate).getTime();
  const actualTimestamp = useMemo(
    () => getStatePosition(roomManager.state),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [roomManager.state.timestamp, issueTime, hlsUrl],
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
    if (!canModifyPlaying) return;

    roomManager.setState({
      onWaitingRoom: true,
      playing: false,
      timestamp: 0,
      timestampIssueDate: new Date(),
    });
  }, [canModifyPlaying, roomManager]);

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
          timestamp={actualTimestamp}
          playing={roomManager.state.playing}
          disablePlayingChange={!canModifyPlaying}
          disableTimestampChange={!canModifyTimestamp}
          onPlayingChange={handlePlayingChange}
          onTimestampChange={handleTimestampChange}
          onEnded={handleEnded}
          topSlot={topSlot}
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
