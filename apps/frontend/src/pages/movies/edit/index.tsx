/* eslint-disable react-hooks/rules-of-hooks */
import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowBack as ArrowBackIcon,
  Cancel as CancelIcon,
  Clear as ClearIcon,
  Delete as DeleteIcon,
  Download as DownloadIcon,
  AcUnit as FreezeIcon,
  Launch as LaunchIcon,
  PlayArrow as PlayArrowIcon,
  Save as SaveIcon,
} from "@mui/icons-material";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Divider,
  FormControlLabel,
  IconButton,
  LinearProgress,
  List,
  ListItem,
  ListItemText,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { useForm, useStore } from "@tanstack/react-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useTypedParams } from "react-router-typesafe-routes";

import type { MovieUpdate } from "@app/common/schemas/movie";
import type { TmdbGenre, TmdbSearchResult } from "@app/common/schemas/tmdb";

import type { DeleteMovieDialogRef } from "~/pages/movies/DeleteMovieDialog";
import PageBar from "~/components/PageBar";
import { api, rawApi } from "~/lib/api";
import { handleNumericInput } from "~/lib/handleNumericInput";
import Poster from "~/pages/movies/components/Poster";
import TmdbImportDialog from "~/pages/movies/components/TmdbImportDialog";
import DeleteMovieDialog from "~/pages/movies/DeleteMovieDialog";
import { routes } from "~/routes";

// Transcoding Testing Component
function TranscodingTestComponent({ movieId }: { movieId: string }) {
  const queryClient = useQueryClient();
  const [pollingEnabled, setPollingEnabled] = useState<Record<string, boolean>>(
    {},
  );

  // Get transcodings
  const {
    data: transcodings,
    isLoading,
    error,
  } = useQuery({
    ...api.transcoding.get.queryOptions(movieId),
    refetchInterval: 5000, // Refresh every 5 seconds
  });

  // Enable polling for transcodings that are in progress (not ready)
  useEffect(() => {
    if (transcodings) {
      const updatedPolling: Record<string, boolean> = {};
      transcodings.forEach((transcoding) => {
        // Enable polling for transcodings that are not ready
        if (!transcoding.ready) {
          updatedPolling[transcoding.id] = true;
        }
      });

      // Only update if there are changes
      if (Object.keys(updatedPolling).length > 0) {
        setPollingEnabled((prev) => ({
          ...prev,
          ...updatedPolling,
        }));
      }
    }
  }, [transcodings]);

  // Freeze mutation
  const freezeMutation = useMutation(
    api.transcoding.freeze.mutationOptions()({
      onSuccess: () => {
        enqueueSnackbar("Transcodings frozen successfully", {
          variant: "success",
        });
        void queryClient.invalidateQueries({
          queryKey: ["transcoding", "get"],
        });
      },
      onError: (error: Error) => {
        enqueueSnackbar(`Error freezing transcodings: ${error.message}`, {
          variant: "error",
        });
      },
    }),
  );

  // Perform mutation
  const performMutation = useMutation({
    mutationFn: ({ transcodingId }: { transcodingId: string }) =>
      rawApi.transcoding.perform(movieId, transcodingId),
    onSuccess: (_, variables) => {
      enqueueSnackbar("Transcoding started", { variant: "success" });
      setPollingEnabled((prev) => ({
        ...prev,
        [variables.transcodingId]: true,
      }));
      void queryClient.invalidateQueries({
        queryKey: ["transcoding", "get"],
      });
    },
    onError: (error) => {
      enqueueSnackbar(`Error starting transcoding: ${error.message}`, {
        variant: "error",
      });
    },
  });

  // Cancel mutation
  const cancelMutation = useMutation({
    mutationFn: ({ transcodingId }: { transcodingId: string }) =>
      rawApi.transcoding.cancel(movieId, transcodingId),
    onSuccess: (_, variables) => {
      enqueueSnackbar("Transcoding cancelled", { variant: "success" });
      setPollingEnabled((prev) => ({
        ...prev,
        [variables.transcodingId]: false,
      }));
      void queryClient.invalidateQueries({
        queryKey: ["transcoding", "get"],
      });
    },
    onError: (error) => {
      enqueueSnackbar(`Error cancelling transcoding: ${error.message}`, {
        variant: "error",
      });
    },
  });

  if (isLoading) {
    return (
      <Card className="mt-3 w-full max-w-4xl">
        <CardContent>
          <div className="flex justify-center p-4">
            <CircularProgress />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="mt-3 w-full max-w-4xl">
        <CardContent>
          <Alert severity="error">
            Error loading transcodings: {error.message}
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mt-3 w-full max-w-4xl">
      <CardContent>
        <Box className="mb-3 flex items-center justify-between">
          <Typography variant="h6">Transcodings (Testing)</Typography>
          <Button
            startIcon={<LaunchIcon />}
            onClick={() => {
              const url = rawApi.movies.generatePlaylistUrl(
                movieId,
                transcodings?.map((t) => t.id) ?? [],
              );
              void navigator.clipboard.writeText(url);
              enqueueSnackbar("Playlist URL copied to clipboard", {
                variant: "success",
              });
            }}
          >
            Copy Playlist URL
          </Button>
          <Button
            startIcon={<FreezeIcon />}
            onClick={() => freezeMutation.mutate(movieId)}
            disabled={freezeMutation.isPending}
            variant="outlined"
          >
            Freeze All
          </Button>
        </Box>

        <Divider className="mb-3" />

        {!transcodings || transcodings.length === 0 ? (
          <Alert severity="info">No transcodings found for this movie</Alert>
        ) : (
          <List>
            {transcodings.map((transcoding) => (
              <TranscodingItem
                key={transcoding.id}
                transcoding={transcoding}
                movieId={movieId}
                onPerform={() =>
                  performMutation.mutate({ transcodingId: transcoding.id })
                }
                onCancel={() =>
                  cancelMutation.mutate({ transcodingId: transcoding.id })
                }
                isPerforming={performMutation.isPending}
                isCancelling={cancelMutation.isPending}
                isPollingEnabled={pollingEnabled[transcoding.id] ?? false}
              />
            ))}
          </List>
        )}
      </CardContent>
    </Card>
  );
}

// Helper function to format seconds as HH:MM:SS
function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }
  return `${minutes}:${secs.toString().padStart(2, "0")}`;
}

// Individual transcoding item component
function TranscodingItem({
  transcoding,
  movieId,
  onPerform,
  onCancel,
  isPerforming,
  isCancelling,
  isPollingEnabled,
}: {
  transcoding: {
    id: string;
    name: string;
    ready: boolean;
    readyAt: Date | null;
  };
  movieId: string;
  onPerform: () => void;
  onCancel: () => void;
  isPerforming: boolean;
  isCancelling: boolean;
  isPollingEnabled: boolean;
}) {
  // Query progress - only enabled when polling is enabled
  const { data: progress } = useQuery({
    ...api.transcoding.getProgress.queryOptions(movieId, transcoding.id),
    enabled: isPollingEnabled,
    refetchInterval: 1000, // Poll every 1 second for real-time updates
  });

  // Calculate time remaining if we have duration info
  const timeRemaining =
    progress?.currentTime != null && progress.totalDuration != null
      ? progress.totalDuration - progress.currentTime
      : null;

  return (
    <ListItem
      className="mb-2 rounded border"
      secondaryAction={
        <Box className="flex gap-2">
          <Button
            size="small"
            startIcon={<PlayArrowIcon />}
            onClick={onPerform}
            disabled={isPerforming}
            variant="outlined"
            color="success"
          >
            Start
          </Button>
          <Button
            size="small"
            startIcon={<CancelIcon />}
            onClick={onCancel}
            disabled={isCancelling || transcoding.ready}
            variant="outlined"
            color="error"
          >
            Cancel
          </Button>
        </Box>
      }
    >
      <ListItemText
        primary={
          <Box className="flex flex-col gap-2">
            <Box className="flex items-center gap-2">
              <Typography variant="body1">{transcoding.name}</Typography>
              {transcoding.ready && (
                <Chip label="Ready" color="success" size="small" />
              )}
              {!transcoding.ready && progress && (
                <Chip
                  label={`${progress.percent.toFixed(1)}%`}
                  color="primary"
                  size="small"
                />
              )}
            </Box>
            {progress && !transcoding.ready && progress.totalDuration && (
              <Box className="w-full max-w-md">
                <LinearProgress
                  variant="determinate"
                  value={Math.min(100, Math.max(0, progress.percent))}
                  className="h-2 rounded"
                />
              </Box>
            )}
          </Box>
        }
        secondary={
          <Box className="mt-1 flex flex-col gap-1">
            <Typography variant="caption">ID: {transcoding.id}</Typography>
            {transcoding.readyAt && (
              <Typography variant="caption">
                Ready at: {new Date(transcoding.readyAt).toLocaleString()}
              </Typography>
            )}
            {progress && !transcoding.ready && (
              <>
                <Typography variant="caption" className="font-mono">
                  Time: {progress.currentTime?.toFixed(0) ?? "N/A"}s
                  {progress.totalDuration && (
                    <> / {progress.totalDuration.toFixed(0)}s</>
                  )}
                  {timeRemaining !== null && timeRemaining > 0 && (
                    <> • Remaining: {formatTime(timeRemaining)}</>
                  )}
                </Typography>
                <Typography variant="caption">
                  Progress: {progress.percent.toFixed(1)}%
                  {progress.speed && (
                    <> • Speed: {progress.speed.toFixed(1)}x</>
                  )}
                  {progress.fps && progress.fps > 0 && (
                    <> • FPS: {progress.fps.toFixed(1)}</>
                  )}
                </Typography>
                {timeRemaining !== null &&
                  timeRemaining > 0 &&
                  progress.speed &&
                  progress.speed > 0 && (
                    <Typography variant="caption">
                      ETA: {formatTime(timeRemaining / progress.speed)}
                    </Typography>
                  )}
                <Typography variant="caption" color="text.secondary">
                  Updated: {new Date(progress.updatedAt).toLocaleTimeString()}
                </Typography>
              </>
            )}
          </Box>
        }
      />
    </ListItem>
  );
}

export default function MovieEdit() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { id } = useTypedParams(routes.movies.edit);
  const formId = useId();
  const [tmdbDialogOpen, setTmdbDialogOpen] = useState(false);
  const deleteDialogRef = useRef<DeleteMovieDialogRef>(null);
  const { data: tmdbGenres } = useQuery({
    ...api.tmdb.getGenres.queryOptions(i18n.language),
  });

  if (!id) {
    void navigate(routes.movies.$path());
    return null;
  }

  const {
    data: movie,
    isLoading,
    error,
  } = useQuery(api.movies.get.queryOptions(id));

  // Save mutation
  const saveMutation = useMutation(
    api.movies.update.mutationOptions(id)({
      onSuccess: () => {
        enqueueSnackbar(t("page.movies.edit.saved"), {
          variant: "success",
        });
      },
      onError: (error) => {
        enqueueSnackbar(t("page.movies.edit.error", { error: error.message }), {
          variant: "error",
        });
      },
    }),
  );

  // Initialize form with TanStack Form
  const form = useForm({
    defaultValues: {
      altTitle: "",
      year: null,
      tmdbId: null,
      published: false,
      tmdbGenresIds: [],
    } as MovieUpdate,
    onSubmit: ({ value }) => {
      saveMutation.mutate({
        altTitle: value.altTitle,
        year: value.year,
        tmdbId: value.tmdbId,
        published: value.published,
        tmdbGenresIds: value.tmdbGenresIds,
      });
    },
  });

  const tmdbId = useStore(form.store, (state) => state.values.tmdbId);

  const { data: tmdbMovie } = useQuery({
    ...api.tmdb.getMovieDetails.queryOptions(tmdbId ?? 0, i18n.language),
    enabled: !!tmdbId,
  });

  // Update form when movie data is loaded
  useEffect(() => {
    if (movie) {
      form.setFieldValue("altTitle", movie.altTitle);
      form.setFieldValue("year", movie.year);
      form.setFieldValue("tmdbId", movie.tmdbId);
      form.setFieldValue("published", movie.published);
      form.setFieldValue("tmdbGenresIds", movie.tmdbGenresIds);
    }
  }, [movie, form]);

  // Handle TMDB import
  const handleTmdbImport = (result: TmdbSearchResult) => {
    form.setFieldValue("altTitle", result.title);
    form.setFieldValue(
      "year",
      result.releaseDate ? new Date(result.releaseDate).getFullYear() : null,
    );
    form.setFieldValue("tmdbId", result.id);
    form.setFieldValue("tmdbGenresIds", result.genreIds);
    enqueueSnackbar(t("page.movies.edit.tmdbImport.imported"), {
      variant: "success",
    });
  };

  return (
    <>
      <PageBar title={t("page.movies.edit.title")} />

      <Box className="flex grow flex-col items-center p-3">
        <Box className="mb-3 flex w-full max-w-4xl items-center gap-2">
          <Button startIcon={<ArrowBackIcon />} onClick={() => navigate(-1)}>
            {t("page.movies.edit.back")}
          </Button>
          <Box className="grow" />
          <Tooltip title="Delete">
            <span>
              <IconButton
                color="error"
                onClick={() => deleteDialogRef.current?.askDeletion(id)}
                disabled={!movie || isLoading}
              >
                <DeleteIcon />
              </IconButton>
            </span>
          </Tooltip>
          <form.Subscribe
            selector={(state) => [
              state.canSubmit,
              state.isSubmitting,
              state.isDirty,
            ]}
            children={([canSubmit, isSubmitting, isDirty]) => (
              <Tooltip title={t("page.movies.edit.save")}>
                <span>
                  <IconButton
                    type="submit"
                    color="primary"
                    disabled={!canSubmit || (isSubmitting ?? false) || !isDirty}
                    form={formId}
                  >
                    <SaveIcon />
                  </IconButton>
                </span>
              </Tooltip>
            )}
          />
        </Box>
        <Card className="w-full max-w-4xl">
          <CardContent>
            {isLoading && (
              <div className="flex justify-center p-4">
                <CircularProgress />
              </div>
            )}

            {error && (
              <Alert severity="error">{t("page.movies.edit.loadError")}</Alert>
            )}

            {!isLoading && movie && (
              <form
                id={formId}
                onSubmit={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  void form.handleSubmit();
                }}
              >
                <div className="flex flex-col">
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Box className="flex shrink-0 justify-center">
                      <Poster movie={movie} tmdbMovie={tmdbMovie} />
                    </Box>

                    <div className="flex grow flex-col gap-3">
                      <form.Field
                        name="published"
                        children={(field) => (
                          <FormControlLabel
                            control={
                              <Checkbox
                                checked={field.state.value}
                                onChange={(e) =>
                                  field.handleChange(e.target.checked)
                                }
                                disabled={saveMutation.isPending}
                              />
                            }
                            label={t("page.movies.edit.publishedLabel")}
                          />
                        )}
                      />
                      <form.Field
                        name="altTitle"
                        children={(field) => (
                          <TextField
                            label={t("page.movies.edit.titleLabel")}
                            value={field.state.value}
                            onChange={(e) => field.handleChange(e.target.value)}
                            onBlur={field.handleBlur}
                            disabled={saveMutation.isPending}
                            fullWidth
                            required
                          />
                        )}
                      />
                      <form.Field
                        name="year"
                        children={(field) => (
                          <TextField
                            label={t("page.movies.edit.yearLabel")}
                            value={field.state.value ?? ""}
                            onChange={(e) =>
                              handleNumericInput(
                                e.target.value,
                                field.handleChange,
                                true,
                              )
                            }
                            onBlur={field.handleBlur}
                            disabled={saveMutation.isPending}
                            fullWidth
                          />
                        )}
                      />
                      <form.Field
                        name="tmdbGenresIds"
                        children={(field) => (
                          <Autocomplete<TmdbGenre, true>
                            multiple
                            options={tmdbGenres ?? []}
                            getOptionLabel={(option) => option.name}
                            value={(tmdbGenres ?? []).filter((genre) =>
                              (field.state.value ?? []).includes(genre.id),
                            )}
                            onChange={(_, newValue) => {
                              field.handleChange(newValue.map((g) => g.id));
                            }}
                            disabled={saveMutation.isPending}
                            renderInput={(params) => (
                              <TextField
                                {...params}
                                label={t("page.movies.edit.genresLabel")}
                              />
                            )}
                            isOptionEqualToValue={(option, value) =>
                              option.id === value.id
                            }
                          />
                        )}
                      />
                      <Button
                        startIcon={<DownloadIcon />}
                        onClick={() => setTmdbDialogOpen(true)}
                        variant="outlined"
                        fullWidth
                      >
                        {t("page.movies.edit.tmdbImport.button")}
                      </Button>
                      {tmdbId && (
                        <Button
                          fullWidth
                          startIcon={<ClearIcon />}
                          onClick={() => form.setFieldValue("tmdbId", null)}
                          variant="outlined"
                          color="warning"
                        >
                          {t("page.movies.edit.clearTmdb")}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Transcoding Testing Component */}
        {!isLoading && movie && <TranscodingTestComponent movieId={id} />}
      </Box>
      <TmdbImportDialog
        open={tmdbDialogOpen}
        onClose={() => setTmdbDialogOpen(false)}
        onImport={handleTmdbImport}
        initialSearchQuery={movie?.altTitle ?? ""}
        initialYear={movie?.year ?? undefined}
      />
      <DeleteMovieDialog ref={deleteDialogRef} />
    </>
  );
}
