import { useMemo, useRef, useState } from "react";
import { Send } from "@mui/icons-material";
import { Divider, IconButton, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import type { Room } from "@app/common/schemas/room";

import { api } from "~/lib/api";
import { useGateway } from "~/lib/gateway/gateway";
import { randomGradient as randomGradientFn } from "~/lib/randomGradient";
import Poster from "~/pages/movies/components/Poster";
import Chat from "./components/Chat";

interface WaitingRoomProps {
  room: Room;
}

export default function WaitingRoom({ room }: WaitingRoomProps) {
  const { i18n, t } = useTranslation();
  const [message, setMessage] = useState("");
  const { roomManager } = useGateway();
  const messageInputRef = useRef<HTMLInputElement>(null);
  const randomGradient = useMemo(() => randomGradientFn(), []);
  const movieQuery = useQuery({
    ...api.movies.get.queryOptions(room.movieId ?? ""),
    enabled: !!room.movieId,
  });

  const { data: tmdbGenres } = useQuery({
    ...api.tmdb.getGenres.queryOptions(i18n.language),
  });

  const tmdbMovieQuery = useQuery({
    ...api.tmdb.getMovieDetails.queryOptions(
      movieQuery.data?.tmdbId ?? 0,
      i18n.language,
    ),
    enabled: !!movieQuery.data?.tmdbId,
  });

  const tags = [
    movieQuery.data?.year ? movieQuery.data.year.toString() : null,
    ...(
      tmdbGenres?.filter((genre) =>
        movieQuery.data?.tmdbGenresIds.includes(genre.id),
      ) ?? []
    ).map((genre) => genre.name),
  ]
    .filter((tag) => tag !== null)
    .join(" • ");

  const handleSendMessage = () => {
    if (message.trim()) {
      roomManager.sendMessage(message);
      setMessage("");
    }
  };

  return (
    <div className="flex max-h-[calc(100vh-96px)] grow flex-col">
      <div
        className="relative -mt-24 max-h-[300px] min-h-[300px] grow"
        style={
          tmdbMovieQuery.data?.backdropUrl
            ? {
                backgroundImage: `url(${tmdbMovieQuery.data.backdropUrl})`,
                backgroundSize: "cover",
              }
            : {
                backgroundImage: randomGradient,
                backgroundBlendMode: "screen",
              }
        }
      >
        <div className="absolute bottom-0 h-[130px] w-full bg-linear-to-t/shorter from-[#393939] to-transparent"></div>
      </div>
      <div className="z-2 flex min-h-[150px] bg-[#393939]">
        <div className="-mt-[5px] flex grow flex-col items-center justify-center gap-4 p-4 sm:flex-row sm:justify-start">
          <Poster
            movie={movieQuery.data}
            tmdbMovie={tmdbMovieQuery.data}
            className="hidden shadow-lg sm:block"
          />
          <div className="flex flex-col gap-3">
            <Typography variant="h4" component="h1" className="font-bold">
              {tmdbMovieQuery.data?.title ??
                movieQuery.data?.altTitle ??
                t("page.rooms.room.noMovieSelected")}
            </Typography>
            {tags && (
              <Typography
                variant="subtitle2"
                className="font-bold text-text-secondary"
              >
                {tags}
              </Typography>
            )}
            {tmdbMovieQuery.data?.overview && (
              <Typography variant="body2" className="text-text-secondary">
                {tmdbMovieQuery.data.overview}
              </Typography>
            )}
          </div>
        </div>
      </div>
      <div className="relative flex grow overflow-hidden bg-black">
        <div className="absolute top-0 h-[130px] w-full bg-linear-to-b/shorter from-[#393939] to-transparent"></div>
        <div className="flex grow">
          <div className="flex grow flex-col">
            <Chat className="pt-[90px]" />
            <Divider />
            <div
              className="flex cursor-text items-center gap-2 bg-white/5 p-4 focus-within:bg-white/10 hover:bg-white/10"
              onClick={() => messageInputRef.current?.focus()}
            >
              <input
                ref={messageInputRef}
                type="text"
                className="w-full border-none p-2 outline-none placeholder:text-text-secondary"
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
              <IconButton
                onClick={(e) => {
                  e.stopPropagation();
                  handleSendMessage();
                }}
                aria-label={t("page.rooms.room.chat.send")}
              >
                <Send />
              </IconButton>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
