import { forwardRef } from "react";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import PeopleIcon from "@mui/icons-material/People";
import PlayCircleIcon from "@mui/icons-material/PlayCircle";
import { Box, Card, CardContent, Chip, Typography } from "@mui/material";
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

    const { data: genres = [] } = useQuery({
      ...api.tmdb.getGenres.queryOptions(i18n.language),
    });

    const { data: users = [] } = useQuery(
      api.rooms.getUsers.queryOptions(room.id),
    );

    const { data: state } = useQuery(api.rooms.getState.queryOptions(room.id));

    // Get genre names from IDs
    const movieGenres = genres.filter((genre) =>
      (tmdbMovie?.genresIds ?? movie?.tmdbGenresIds ?? []).includes(genre.id),
    );

    const title = tmdbMovie?.title ?? movie?.altTitle;
    const year = tmdbMovie?.year ?? movie?.year;
    const overview = tmdbMovie?.overview;

    const userCount = users.length;
    const isPlaying = state && !state.onWaitingRoom;

    return (
      <Card
        className="flex gap-4"
        ref={forwardedRef}
        onFocus={onFocus}
        onMouseEnter={onMouseEnter}
      >
        <Poster
          movie={movie}
          tmdbMovie={tmdbMovie}
          className="rounded-none"
          gradientSeed={room.id}
        />

        <CardContent className="flex flex-1 flex-col gap-2">
          {/* Title + Room Name */}
          <div>
            <Typography variant="h6" component="div">
              {title && room.name
                ? `${title} - ${room.name}`
                : (title ?? room.name)}
            </Typography>
          </div>

          {/* Year + Genres */}
          <Box className="flex flex-wrap items-center gap-2">
            {year && (
              <Typography variant="body2" color="text.secondary">
                {year}
              </Typography>
            )}
            {movieGenres.map((genre) => (
              <Chip
                key={genre.id}
                label={genre.name}
                size="small"
                variant="outlined"
              />
            ))}
          </Box>

          {/* Movie Description */}
          {overview && (
            <Typography
              variant="body2"
              color="text.secondary"
              className="line-clamp-3"
            >
              {overview}
            </Typography>
          )}
        </CardContent>

        {/* User Count and Status */}
        <CardContent className="flex min-w-[120px] flex-col items-center justify-center gap-3">
          <Box className="flex flex-col items-center gap-1">
            <PeopleIcon fontSize="large" color="action" />
            <Typography variant="h6" component="div">
              {userCount}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {userCount === 1 ? "viewer" : "viewers"}
            </Typography>
          </Box>

          {state && (
            <Chip
              icon={isPlaying ? <PlayCircleIcon /> : <HourglassEmptyIcon />}
              label={isPlaying ? "Playing" : "Waiting"}
              color={isPlaying ? "success" : "default"}
              size="small"
              variant="outlined"
            />
          )}
        </CardContent>
      </Card>
    );
  },
);

RoomCard.displayName = "RoomCard";

export default RoomCard;
