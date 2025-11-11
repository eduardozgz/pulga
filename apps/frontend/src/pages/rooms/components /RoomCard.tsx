import { forwardRef } from "react";
import { Card, CardContent, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import type { Room } from "@app/common/schemas/room";

import { api } from "~/lib/api";
import Poster from "~/pages/movies/components/Poster";

interface RoomCardProps {
  room: Room;
  onFocus?: () => void;
  onMouseEnter?: () => void;
}
// TODO show properly the room data and state

const RoomCard = forwardRef<HTMLDivElement, RoomCardProps>(
  ({ room, onFocus, onMouseEnter }, forwardedRef) => {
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

    return (
      <Card
        className="flex gap-4"
        ref={forwardedRef}
        onFocus={onFocus}
        onMouseEnter={onMouseEnter}
      >
        <Poster movie={movie} tmdbMovie={tmdbMovie} className="rounded-none" />
        <CardContent>
          <Typography variant="h6">
            {tmdbMovie?.title ?? movie?.altTitle ?? room.name}
          </Typography>
        </CardContent>
      </Card>
    );
  },
);

RoomCard.displayName = "RoomCard";

export default RoomCard;
