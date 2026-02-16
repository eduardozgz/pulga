import { Alert, Box, CircularProgress } from "@mui/material";
import { useMutation, useQuery } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { useTranslation } from "react-i18next";
import { useTypedParams } from "react-router-typesafe-routes";

import PageBar from "~/components/PageBar";
import { api } from "~/lib/api";
import { routes } from "~/routes";
import { MovieEditForm } from "./form";

export default function MovieEdit() {
  const { t } = useTranslation();
  const { id } = useTypedParams(routes.movies.edit);
  const {
    data: movie,
    isLoading,
    error,
    refetch,
  } = useQuery(api.movies.get.queryOptions(id));

  // Save mutation
  const saveMutation = useMutation(
    api.movies.update.mutationOptions(id)({
      onSuccess: async () => {
        enqueueSnackbar(t("page.movies.edit.saved"), {
          variant: "success",
        });
        await refetch();
      },
    }),
  );

  return (
    <>
      <PageBar title={t("page.movies.edit.title")} />

      <Box className="flex grow flex-col items-center p-3">
        {isLoading && (
          <div className="flex justify-center p-4">
            <CircularProgress />
          </div>
        )}

        {error && (
          <Alert severity="error">{t("page.movies.edit.loadError")}</Alert>
        )}
        {movie && (
          <MovieEditForm
            movie={movie}
            onSubmit={(value) => saveMutation.mutateAsync(value)}
          />
        )}
      </Box>
    </>
  );
}
