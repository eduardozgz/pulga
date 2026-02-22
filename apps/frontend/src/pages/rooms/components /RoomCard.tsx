import { forwardRef } from "react";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import PlayCircleIcon from "@mui/icons-material/PlayCircle";
import { Card, CardContent, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import type { Room } from "@app/common/schemas/room";

import { api } from "~/lib/api";
import { useRandomGradient } from "~/lib/randomGradient";
import { useMovieTags } from "~/lib/useMovieTags";
import Poster from "~/pages/movies/components/Poster";

interface RoomCardProps {
  room: Room;
  onFocus?: () => void;
  onMouseEnter?: () => void;
}

const RoomCard = forwardRef<HTMLDivElement, RoomCardProps>(
  ({ room, onFocus, onMouseEnter }, forwardedRef) => {
    const { t } = useTranslation();
    const randomGradient = useRandomGradient(room.id);
    const { i18n } = useTranslation();

    const { data: movie } = useQuery({
      ...api.movies.get.queryOptions(room.movieId ?? ""),
      enabled: !!room.movieId,
    });

    const { data: tmdbMovie } = useQuery({
      ...api.tmdb.getMovieDetails.queryOptions(
        movie?.tmdbId ?? 0,
        i18n.language,
      ),
      enabled: !!movie?.tmdbId,
    });
    const { data: users = [] } = useQuery(
      api.rooms.getUsers.queryOptions(room.id),
    );

    const { data: state } = useQuery(api.rooms.getState.queryOptions(room.id));

    const tags = useMovieTags(movie);

    const title = tmdbMovie?.title ?? movie?.altTitle;
    const overview = tmdbMovie?.overview;

    const userCount = users.length;
    const isPlaying = state && !state.onWaitingRoom;

    return (
      <Card
        className="flex flex-col sm:flex-row"
        ref={forwardedRef}
        onFocus={onFocus}
        onMouseEnter={onMouseEnter}
      >
        <Poster
          movie={movie}
          tmdbMovie={tmdbMovie}
          className="hidden rounded-none sm:block"
          gradientSeed={room.id}
        />
        <div
          className="relative -mt-24 max-h-[300px] min-h-[300px] grow bg-center bg-no-repeat sm:hidden"
          style={
            tmdbMovie?.backdropUrl
              ? {
                  backgroundImage: `url(${tmdbMovie.backdropUrl})`,
                  backgroundSize: "cover",
                }
              : {
                  backgroundImage: randomGradient,
                  backgroundBlendMode: "screen",
                }
          }
        />

        <CardContent className="flex flex-1 flex-col gap-2 p-4">
          {/* Title + Room Name */}
          <div className="flex items-center justify-between gap-2">
            <Typography variant="h6" component="div">
              {title && room.name
                ? `${title} — ${room.name}`
                : (title ?? room.name)}
            </Typography>
            <div className="flex flex-col rounded-sm bg-white/20 p-2">
              {state && (
                <div className="flex items-center gap-1">
                  {isPlaying ? (
                    <PlayCircleIcon fontSize="small" />
                  ) : (
                    <HourglassEmptyIcon fontSize="small" />
                  )}
                  <span className="text-nowrap">
                    {userCount}{" "}
                    {isPlaying
                      ? t("page.rooms.roomCard.viewing")
                      : t("page.rooms.roomCard.waiting")}
                  </span>
                </div>
              )}
            </div>
          </div>

          {tags && (
            <Typography
              variant="subtitle2"
              className="font-bold text-text-secondary"
            >
              {tags}
            </Typography>
          )}

          {overview && (
            <Typography variant="body2" color="text.secondary">
              {overview}
            </Typography>
          )}
        </CardContent>
      </Card>
    );
  },
);

RoomCard.displayName = "RoomCard";

export default RoomCard;
