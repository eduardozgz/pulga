import { useState } from "react";
import { Search as SearchIcon } from "@mui/icons-material";
import {
  Avatar,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  List,
  ListItem,
  ListItemAvatar,
  ListItemButton,
  ListItemText,
  TextField,
  Typography,
} from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useDebounceValue } from "usehooks-ts";

import type { Movie } from "@app/common/schemas/movie";

import { api } from "~/lib/api";

interface MovieSelectDialogProps {
  open: boolean;
  onClose: () => void;
  onSelect: (movie: Movie) => void;
}

export default function MovieSelectDialog({
  open,
  onClose,
  onSelect,
}: MovieSelectDialogProps) {
  const { t, i18n } = useTranslation();
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery] = useDebounceValue(searchQuery, 500);

  // Fetch genres once
  const { data: genres = [] } = useQuery({
    ...api.tmdb.getGenres.queryOptions(i18n.language),
    enabled: open,
  });

  // Search movies with debounce
  const {
    data: searchResults = [],
    isLoading: isSearching,
    isFetching,
  } = useQuery({
    ...api.movies.getMany.queryOptions({
      published: true,
      search: debouncedQuery,
      skip: 0,
      limit: 20,
    }),
    enabled: open,
  });

  // Fetch TMDB details for movies with tmdbId
  const tmdbIds = searchResults.map((movie) => movie.tmdbId).filter(Boolean);

  const { data: tmdbDetails = [] } = useQuery({
    ...api.tmdb.getMovieDetailsBulk.queryOptions(tmdbIds, i18n.language),
    enabled: tmdbIds.length > 0,
  });

  const handleSelectMovie = (movie: Movie) => {
    onSelect(movie);
    onClose();
  };

  // Reset search when dialog opens
  const handleEnter = () => {
    setSearchQuery("");
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      slotProps={{
        transition: {
          onEnter: handleEnter,
        },
      }}
    >
      <DialogTitle>
        <div className="mt-1 mb-2 flex flex-col gap-4">
          <Typography variant="h6">
            {t("page.rooms.room.settings.selectMovie")}
          </Typography>
          <TextField
            autoFocus
            fullWidth
            label={t("page.rooms.room.settings.searchMovie")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon />
                  </InputAdornment>
                ),
                endAdornment: isFetching && (
                  <InputAdornment position="end">
                    <CircularProgress size={20} />
                  </InputAdornment>
                ),
              },
            }}
          />
        </div>
      </DialogTitle>
      <DialogContent>
        {isSearching && (
          <Box className="flex justify-center p-4">
            <CircularProgress />
          </Box>
        )}

        {!isSearching && searchResults.length === 0 && debouncedQuery && (
          <Typography variant="body2" color="text.secondary" align="center">
            {t("page.rooms.room.settings.noMoviesFound")}
          </Typography>
        )}

        {searchResults.length > 0 && (
          <List>
            {searchResults.map((movie) => {
              const tmdbMovie = Object.values(tmdbDetails).find(
                (tmdb) => tmdb.id === movie.tmdbId,
              );

              const genreNames = movie.tmdbGenresIds
                .map((id) => genres.find((g) => g.id === id)?.name)
                .filter((name): name is string => name !== undefined);

              return (
                <ListItem key={movie.id} disablePadding>
                  <ListItemButton onClick={() => handleSelectMovie(movie)}>
                    <ListItemAvatar>
                      <Avatar
                        src={tmdbMovie?.posterUrl ?? undefined}
                        alt={tmdbMovie?.title ?? movie.altTitle}
                        variant="rounded"
                        sx={{ width: 56, height: 84, marginRight: 2 }}
                      >
                        ?
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      primary={
                        <Typography variant="subtitle1">
                          {tmdbMovie?.title ?? movie.altTitle}{" "}
                          {movie.year && `(${movie.year})`}
                        </Typography>
                      }
                      secondary={
                        <>
                          {genreNames.length > 0 && (
                            <Typography
                              variant="body2"
                              color="text.secondary"
                              component="span"
                            >
                              {genreNames.join(", ")}
                            </Typography>
                          )}
                          {tmdbMovie?.overview && (
                            <Typography
                              variant="body2"
                              color="text.secondary"
                              component="span"
                              sx={{
                                mt: 0.5,
                                display: "-webkit-box",
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: "vertical",
                                overflow: "hidden",
                              }}
                            >
                              {tmdbMovie.overview}
                            </Typography>
                          )}
                        </>
                      }
                    />
                  </ListItemButton>
                </ListItem>
              );
            })}
          </List>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>
          {t("page.rooms.room.settings.cancel")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
