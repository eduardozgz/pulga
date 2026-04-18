import { useId, useRef, useState } from "react";
import {
  ArrowBack as ArrowBackIcon,
  Clear as ClearIcon,
  Delete as DeleteIcon,
  Download as DownloadIcon,
  Save as SaveIcon,
} from "@mui/icons-material";
import {
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  FormControlLabel,
  IconButton,
  TextField,
  Tooltip,
} from "@mui/material";
import { useForm, useStore } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { useTranslation } from "react-i18next";
import { useTypedParams } from "react-router-typesafe-routes";

import type { Movie, MovieUpdate } from "@app/common/schemas/movie";
import type { TmdbGenre, TmdbSearchResult } from "@app/common/schemas/tmdb";

import type { DeleteMovieDialogRef } from "~/pages/movies/DeleteMovieDialog";
import { api } from "~/lib/api";
import { handleNumericInput } from "~/lib/handleNumericInput";
import { useConfirmOnLeave, useNavigate } from "~/lib/navigation";
import Poster from "~/pages/movies/components/Poster";
import TmdbImportDialog from "~/pages/movies/components/TmdbImportDialog";
import DeleteMovieDialog from "~/pages/movies/DeleteMovieDialog";
import { routes } from "~/routes";
import { TranscodingConfig } from "./TranscodingConfig";

interface EditForm {
  movie: Movie;
  onSubmit: (value: MovieUpdate) => Promise<Movie>;
}
export function MovieEditForm({ movie, onSubmit }: EditForm) {
  const navigate = useNavigate();
  const { id } = useTypedParams(routes.movies.edit);
  const formId = useId();
  const deleteDialogRef = useRef<DeleteMovieDialogRef>(null);
  const [tmdbDialogOpen, setTmdbDialogOpen] = useState(false);
  const { t, i18n } = useTranslation();

  const form = useForm({
    defaultValues: movie,
    onSubmit: async ({ value, formApi }) => {
      await onSubmit(value);
      formApi.reset();
    },
  });

  const { data: tmdbGenres } = useQuery({
    ...api.tmdb.getGenres.queryOptions(i18n.language),
  });

  const tmdbId = useStore(form.store, (state) => state.values.tmdbId);

  const { data: tmdbMovie } = useQuery({
    ...api.tmdb.getMovieDetails.queryOptions(tmdbId ?? 0, i18n.language),
    enabled: !!tmdbId,
  });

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

  const isDirty = useStore(form.store, (state) => state.isDirty);
  const isSubmitting = useStore(form.store, (state) => state.isSubmitting);
  useConfirmOnLeave(isDirty || isSubmitting);

  return (
    <>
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
              disabled={!movie}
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
        <CardContent className="flex flex-col gap-4">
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
                    name="publishedAt"
                    children={(field) => (
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={!!field.state.value}
                            onChange={(e) =>
                              field.handleChange(
                                e.target.checked ? new Date() : null,
                              )
                            }
                            disabled={isSubmitting}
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
                        disabled={isSubmitting}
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
                        disabled={isSubmitting}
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
                          field.state.value.includes(genre.id),
                        )}
                        onChange={(_, newValue) => {
                          field.handleChange(newValue.map((g) => g.id));
                        }}
                        disabled={isSubmitting}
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
        </CardContent>
      </Card>

      <TranscodingConfig
        className="mt-4 h-[400px] w-full max-w-4xl"
        movieId={movie.id}
        uploadId={movie.uploadId}
      />

      <TmdbImportDialog
        open={tmdbDialogOpen}
        onClose={() => setTmdbDialogOpen(false)}
        onImport={handleTmdbImport}
        initialSearchQuery={movie.altTitle}
        initialYear={movie.year ?? undefined}
      />
      <DeleteMovieDialog ref={deleteDialogRef} />
    </>
  );
}
