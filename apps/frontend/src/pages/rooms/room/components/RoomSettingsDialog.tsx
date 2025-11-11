import { useState } from "react";
import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  FormGroup,
  TextField,
  Typography,
} from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import type { Movie } from "@app/common/schemas/movie";
import type { Room } from "@app/common/schemas/room";

import { api } from "~/lib/api";
import MovieSelectDialog from "./MovieSelectDialog";

interface RoomSettingsDialogProps {
  open: boolean;
  onClose: () => void;
  room: Room;
}

export default function RoomSettingsDialog({
  open,
  onClose,
  room,
}: RoomSettingsDialogProps) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [name, setName] = useState(room.name);
  const [movieId, setMovieId] = useState<string | null>(room.movieId);
  const [anyoneCanModifyPlaying, setAnyoneCanModifyPlaying] = useState(
    room.anyoneCanModify.playing,
  );
  const [anyoneCanModifyTimestamp, setAnyoneCanModifyTimestamp] = useState(
    room.anyoneCanModify.timestamp,
  );
  const [movieSelectOpen, setMovieSelectOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  // Fetch movie details if movieId is set
  const movieQuery = useQuery({
    ...api.movies.get.queryOptions(movieId ?? ""),
    enabled: !!movieId,
  });

  const tmdbMovieQuery = useQuery({
    ...api.tmdb.getMovieDetails.queryOptions(
      movieQuery.data?.tmdbId ?? 0,
      i18n.language,
    ),
    enabled: !!movieQuery.data?.tmdbId,
  });

  const updateMutation = useMutation(
    api.rooms.update.mutationOptions(room.id)({
      onSuccess: () => {
        void queryClient.invalidateQueries({
          queryKey: api.rooms.get.queryKey(room.id),
        });
        onClose();
      },
    }),
  );

  const deleteMutation = useMutation(api.rooms.delete.mutationOptions()({}));

  const handleSave = () => {
    updateMutation.mutate({
      name,
      movieId,
      anyoneCanModify: {
        playing: anyoneCanModifyPlaying,
        timestamp: anyoneCanModifyTimestamp,
      },
    });
  };

  const handleMovieSelect = (movie: Movie) => {
    setMovieId(movie.id);
  };

  const handleRemoveMovie = () => {
    setMovieId(null);
  };

  const handleDelete = () => {
    deleteMutation.mutate(room.id);
  };

  // Reset form when dialog opens
  const handleEnter = () => {
    setName(room.name);
    setMovieId(room.movieId);
    setAnyoneCanModifyPlaying(room.anyoneCanModify.playing);
    setAnyoneCanModifyTimestamp(room.anyoneCanModify.timestamp);
  };

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth="sm"
        fullWidth
        slotProps={{
          transition: {
            onEnter: handleEnter,
          },
        }}
      >
        <DialogTitle>{t("page.rooms.room.settings.title")}</DialogTitle>
        <DialogContent>
          <div className="mt-2 flex flex-col gap-4">
            <TextField
              fullWidth
              label={t("page.rooms.room.settings.roomName")}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <div>
              <Typography variant="subtitle2" className="mb-2">
                {t("page.rooms.room.settings.movie")}
              </Typography>
              {movieId && movieQuery.data ? (
                <div className="flex items-center gap-2">
                  <Typography variant="body2" className="flex-1">
                    {tmdbMovieQuery.data?.title ?? movieQuery.data.altTitle}
                    {movieQuery.data.year && ` (${movieQuery.data.year})`}
                  </Typography>
                  <Button size="small" onClick={() => setMovieSelectOpen(true)}>
                    {t("page.rooms.room.settings.change")}
                  </Button>
                  <Button
                    size="small"
                    color="error"
                    onClick={handleRemoveMovie}
                  >
                    {t("page.rooms.room.settings.remove")}
                  </Button>
                </div>
              ) : (
                <Button
                  variant="outlined"
                  onClick={() => setMovieSelectOpen(true)}
                  fullWidth
                >
                  {t("page.rooms.room.settings.selectMovie")}
                </Button>
              )}
            </div>
            <div>
              <Typography variant="subtitle2" className="mb-2">
                {t("page.rooms.room.settings.permissions")}
              </Typography>
              <FormGroup>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={anyoneCanModifyPlaying}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setAnyoneCanModifyPlaying(checked);
                        // Disable seeking when play is disabled
                        if (!checked) {
                          setAnyoneCanModifyTimestamp(false);
                        }
                      }}
                    />
                  }
                  label={t("page.rooms.room.settings.anyoneCanPlay")}
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={anyoneCanModifyTimestamp}
                      disabled={!anyoneCanModifyPlaying}
                      onChange={(e) =>
                        setAnyoneCanModifyTimestamp(e.target.checked)
                      }
                    />
                  }
                  label={t("page.rooms.room.settings.anyoneCanSeek")}
                />
              </FormGroup>
            </div>
          </div>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirmOpen(true)} color="error">
            {t("page.rooms.deleteDialog.delete")}
          </Button>
          <div className="flex-1" />
          <Button onClick={onClose}>
            {t("page.rooms.room.settings.cancel")}
          </Button>
          <Button
            onClick={handleSave}
            variant="contained"
            disabled={updateMutation.isPending || !name.trim()}
          >
            {t("page.rooms.room.settings.save")}
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>{t("page.rooms.deleteDialog.title")}</DialogTitle>
        <DialogContent>
          <Typography>{t("page.rooms.deleteDialog.message")}</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirmOpen(false)}>
            {t("page.rooms.deleteDialog.cancel")}
          </Button>
          <Button
            onClick={handleDelete}
            variant="contained"
            color="error"
            disabled={deleteMutation.isPending}
          >
            {t("page.rooms.deleteDialog.delete")}
          </Button>
        </DialogActions>
      </Dialog>
      <MovieSelectDialog
        open={movieSelectOpen}
        onClose={() => setMovieSelectOpen(false)}
        onSelect={handleMovieSelect}
      />
    </>
  );
}
