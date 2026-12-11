import { useEffect, useRef, useState } from "react";
import { Settings as SettingsIcon } from "@mui/icons-material";
import { Button, IconButton } from "@mui/material";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { useTranslation } from "react-i18next";
import { useTypedParams } from "react-router-typesafe-routes";
import { ReadyState } from "react-use-websocket-lite";

import snoot17 from "~/assets/snoots/17.svg";
import LoadingScreen from "~/components/LoadingScreen";
import PageBar from "~/components/PageBar";
import { api } from "~/lib/api";
import { attemptErrorTranslation } from "~/lib/attemptErrorTranslation";
import { useGateway } from "~/lib/gateway/gateway";
import { isKnownError } from "~/lib/isKnownError";
import { useNavigate } from "~/lib/navigation";
import { pageShowsNotFound } from "~/lib/react-query";
import { useAssertedSession } from "~/lib/useAssertedSession";
import AudioCover from "~/pages/movies/components/AudioCover";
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
  const room = useQuery({
    ...api.rooms.get.queryOptions(id),
    ...pageShowsNotFound,
  });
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
      enqueueSnackbar(t("page.rooms.room.deleted"), { variant: "info" });
      void (async (): Promise<void> => {
        await navigate(routes.rooms.$path());
        await queryClient.resetQueries({
          queryKey: api.rooms.getMany.queryKey({}),
        });
      })();
    }
  }, [roomManager.deleted, queryClient, navigate, id, t]);

  // Cached data of a deleted room must not hide the error
  if (room.error && (!room.data || isKnownError(room.error, "NOT_FOUND"))) {
    return (
      <>
        <PageBar title={t("page.rooms.title")} />
        <div className="relative flex h-[calc(100dvh-88px)] flex-col items-center justify-center overflow-clip p-10">
          <div className="absolute right-0 bottom-0 left-0 flex justify-center">
            <img
              src={snoot17}
              alt=""
              className="w-1/4 translate-y-1/3 opacity-5 invert"
            />
          </div>
          <h1 className="mb-4 text-4xl font-bold">
            {t("page.notFound.title")}
          </h1>
          <p className="text-center text-lg">
            {isKnownError(room.error, "NOT_FOUND")
              ? t("page.rooms.room.notFound")
              : attemptErrorTranslation(t, room.error.message)}
          </p>
          <div className="mt-4 flex gap-2">
            <Button variant="contained" href={routes.rooms.$path()}>
              {t("page.rooms.room.backToRooms")}
            </Button>
          </div>
        </div>
      </>
    );
  }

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
        {roomManager.state.onWaitingRoom || !room.data.movieId ? (
          <>
            <PageBar title={roomName}>{ownerActions}</PageBar>
            <WaitingRoom room={room.data} />
          </>
        ) : (
          <PlayRoom
            room={room.data}
            className="flex h-dvh grow"
            topSlot={
              <PlayerPageBar title={roomName}>{ownerActions}</PlayerPageBar>
            }
            poster={
              <AudioCover
                movie={movieQuery.data}
                tmdbMovie={tmdbMovieQuery.data}
                gradientSeed={room.data.id}
              />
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
