import { useEffect, useRef, useState } from "react";
import { Settings as SettingsIcon } from "@mui/icons-material";
import { IconButton } from "@mui/material";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useTypedParams } from "react-router-typesafe-routes";
import { ReadyState } from "react-use-websocket-lite";

import LoadingScreen from "~/components/LoadingScreen";
import PageBar from "~/components/PageBar";
import { api } from "~/lib/api";
import { useGateway } from "~/lib/gateway/gateway";
import { useAssertedSession } from "~/lib/useAssertedSession";
import { routes } from "~/routes";
import PlayerPageBar from "./components/PlayerPageBar";
import RoomSettingsDialog from "./components/RoomSettingsDialog";
import SessionControlButton from "./components/SessionControlButton";
import { ChatInputStateProvider } from "./lib/chat-state-provider";
import PlayRoom from "./PlayRoom";
import WaitingRoom from "./WaitingRoom";

export default function Room() {
  const { id } = useTypedParams(routes.rooms.details);
  const { i18n } = useTranslation();
  const queryClient = useQueryClient();
  const { roomManager, readyState } = useGateway();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const fullScreenContainerRef = useRef<HTMLDivElement>(null);
  const room = useQuery(api.rooms.get.queryOptions(id ?? ""));
  const session = useAssertedSession();
  const movieQuery = useQuery({
    ...api.movies.get.queryOptions(room.data?.movieId ?? ""),
    enabled: !!room.data?.movieId,
  });
  const tmdbMovieQuery = useQuery({
    ...api.tmdb.getMovieDetails.queryOptions(
      movieQuery.data?.tmdbId ?? 0,
      i18n.language,
    ),
    enabled: !!movieQuery.data?.tmdbId,
  });

  useEffect(() => {
    if (!id || readyState !== ReadyState.OPEN) return;

    roomManager.join(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readyState]);

  // When leaving the page, leave the room
  useEffect(() => {
    return () => {
      roomManager.leave();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (roomManager.deleted && id) {
      void (async (): Promise<void> => {
        await navigate(routes.rooms.$path());
        await queryClient.resetQueries({
          queryKey: api.rooms.getMany.queryKey({}),
        });
      })();
    }
  }, [roomManager.deleted, queryClient, navigate, id]);

  // Show loading state
  if (!room.data) {
    return (
      <>
        <PageBar title={t("page.rooms.room.loading")}></PageBar>
        <LoadingScreen />
      </>
    );
  }

  const isOwner = session.user.id === room.data.ownerId;

  const roomName = [
    t("page.rooms.room.roomTitle", {
      name: room.data.name,
      interpolation: { escapeValue: false },
    }),
    tmdbMovieQuery.data?.title ?? movieQuery.data?.altTitle,
  ]
    .filter(Boolean)
    .join(" • ");

  const ownerActions = isOwner ? (
    <div className="ml-auto flex items-center gap-2">
      <SessionControlButton roomId={room.data.id} movieId={room.data.movieId} />
      <IconButton
        color="inherit"
        onClick={() => setSettingsOpen(true)}
        aria-label={t("page.rooms.room.settings.open")}
      >
        <SettingsIcon />
      </IconButton>
    </div>
  ) : null;

  return (
    <ChatInputStateProvider>
      <div className="flex grow flex-col" ref={fullScreenContainerRef}>
        {roomManager.state.onWaitingRoom ? (
          <>
            <PageBar title={roomName}>{ownerActions}</PageBar>
            <WaitingRoom room={room.data} />
          </>
        ) : (
          <PlayRoom
            className="flex max-h-screen grow"
            topSlot={
              <PlayerPageBar title={roomName}>{ownerActions}</PlayerPageBar>
            }
          />
        )}
        <RoomSettingsDialog
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          room={room.data}
        />
      </div>
    </ChatInputStateProvider>
  );
}
