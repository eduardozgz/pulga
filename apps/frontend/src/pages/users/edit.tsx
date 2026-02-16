import { ArrowBack as ArrowBackIcon } from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
} from "@mui/material";
import { useMutation, useQuery } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { useTranslation } from "react-i18next";
import { useTypedParams } from "react-router-typesafe-routes";

import PageBar from "~/components/PageBar";
import { api } from "~/lib/api";
import { useNavigate } from "~/lib/navigation";
import { queryClient } from "~/lib/react-query";
import { routes } from "~/routes";
import { EditForm } from "./edit-form";

export default function UserEdit() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useTypedParams(routes.users.edit);

  const {
    data: user,
    isLoading,
    error,
  } = useQuery(api.users.get.queryOptions(id));

  // Save mutation
  const saveMutation = useMutation(
    api.users.update.mutationOptions(id)({
      onSuccess: () => {
        enqueueSnackbar(t("page.users.edit.saved"), {
          variant: "success",
        });
        // Invalidate queries to refresh data
        void queryClient.invalidateQueries({ queryKey: ["users"] });
      },
      onError: (error) => {
        enqueueSnackbar(t("page.users.edit.error", { error: error.message }), {
          variant: "error",
        });
      },
    }),
  );

  return (
    <>
      <PageBar title={t("page.users.edit.title")} />

      <Box className="flex grow flex-col items-center p-3">
        <Box className="mb-3 flex w-full max-w-2xl">
          <Button
            startIcon={<ArrowBackIcon />}
            onClick={() => navigate(routes.users.$path())}
          >
            {t("page.users.edit.back")}
          </Button>
        </Box>
        <Card className="w-full max-w-2xl">
          <CardContent className="flex flex-col gap-4">
            {isLoading && (
              <div className="flex justify-center p-4">
                <CircularProgress />
              </div>
            )}

            {error && (
              <Alert severity="error">{t("page.users.edit.loadError")}</Alert>
            )}

            {user && (
              <EditForm
                user={user}
                onSubmit={(value) => saveMutation.mutateAsync(value)}
              />
            )}
          </CardContent>
        </Card>
      </Box>
    </>
  );
}
