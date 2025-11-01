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

import type { TmdbSearchResult } from "@app/common/schemas/tmdb";

import { api } from "~/lib/api";
import { handleNumericInput } from "~/lib/handleNumericInput";

interface TmdbImportDialogProps {
  open: boolean;
  onClose: () => void;
  onImport: (result: TmdbSearchResult, genreNames: string[]) => void;
  initialSearchQuery?: string;
  initialYear?: number | undefined;
}

export default function TmdbImportDialog({
  open,
  onClose,
  onImport,
  initialSearchQuery = "",
  initialYear,
}: TmdbImportDialogProps) {
  const { t, i18n } = useTranslation();
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [year, setYear] = useState(initialYear);
  const [debouncedQuery] = useDebounceValue(searchQuery, 500);
  const [debouncedYear] = useDebounceValue(year, 500);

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
    ...api.tmdb.searchMovies.queryOptions(debouncedQuery, debouncedYear),
    enabled: debouncedQuery.length > 0,
  });

  const handleSelectMovie = (result: TmdbSearchResult) => {
    // Map genre IDs to genre names
    const genreNames = result.genreIds
      .map((id) => genres.find((g) => g.id === id)?.name)
      .filter((name): name is string => name !== undefined);

    onImport(result, genreNames);
    onClose();
  };

  // Reset search when dialog opens
  const handleEnter = () => {
    setSearchQuery(initialSearchQuery);
    setYear(initialYear);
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
      <DialogTitle>{t("page.movies.edit.tmdbImport.title")}</DialogTitle>
      <DialogContent>
        <div className="mt-1 mb-2 flex flex-col gap-4">
          <TextField
            autoFocus
            fullWidth
            label={t("page.movies.edit.tmdbImport.searchLabel")}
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
          <TextField
            fullWidth
            label={t("page.movies.edit.tmdbImport.yearLabel")}
            value={year}
            onChange={(e) => handleNumericInput(e.target.value, setYear, true)}
          />
        </div>

        {isSearching && debouncedQuery && (
          <Box className="flex justify-center p-4">
            <CircularProgress />
          </Box>
        )}

        {!isSearching && debouncedQuery && searchResults.length === 0 && (
          <Typography variant="body2" color="text.secondary" align="center">
            {t("page.movies.edit.tmdbImport.noResults")}
          </Typography>
        )}

        {searchResults.length > 0 && (
          <List>
            {searchResults.map((result) => {
              const genreNames = result.genreIds
                .map((id) => genres.find((g) => g.id === id)?.name)
                .filter((name): name is string => name !== undefined);

              const year = result.releaseDate
                ? new Date(result.releaseDate).getFullYear()
                : null;

              return (
                <ListItem key={result.id} disablePadding>
                  <ListItemButton onClick={() => handleSelectMovie(result)}>
                    <ListItemAvatar>
                      <Avatar
                        src={result.posterUrl ?? undefined}
                        alt={result.title}
                        variant="rounded"
                        sx={{ width: 56, height: 84, marginRight: 2 }}
                      >
                        ?
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      primary={
                        <Typography variant="subtitle1">
                          {result.title} {year && `(${year})`}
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
                          {result.overview && (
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
                              {result.overview}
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

        {!debouncedQuery && (
          <Typography variant="body2" color="text.secondary" align="center">
            {t("page.movies.edit.tmdbImport.startSearching")}
          </Typography>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>
          {t("page.movies.edit.tmdbImport.cancel")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
