import { forwardRef, useImperativeHandle, useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";
import { useMutation, useQuery } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { useTranslation } from "react-i18next";

import { api } from "~/lib/api";
import { useNavigate } from "~/lib/navigation";
import { queryClient } from "~/lib/react-query";
import { routes } from "~/routes";

export interface DeleteMovieDialogRef {
  askDeletion: (movieId: string) => void;
}

const DeleteMovieDialog = forwardRef<DeleteMovieDialogRef>((_, ref) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [movieId, setMovieId] = useState<string | null>(null);

  // Fetch movie data when movieId is set
  const { data: movie } = useQuery({
    ...api.movies.get.queryOptions(movieId ?? ""),
    enabled: !!movieId,
  });

  // Delete mutation
  const deleteMutation = useMutation(
    api.movies.delete.mutationOptions()({
      onSuccess: async () => {
        enqueueSnackbar(t("page.movies.delete.deleted"), {
          variant: "success",
        });
        await navigate(routes.movies.$path());
        await queryClient.invalidateQueries({
          queryKey: ["movies", "getMany"],
        });
        await queryClient.invalidateQueries({
          queryKey: ["movies", "getDisplayableSections"],
        });
      },
      onError: (error) => {
        enqueueSnackbar(
          t("page.movies.delete.error", { error: error.message }),
          {
            variant: "error",
          },
        );
      },
    }),
  );

  useImperativeHandle(ref, () => ({
    askDeletion: (id: string) => {
      setMovieId(id);
    },
  }));

  const handleClose = () => {
    setMovieId(null);
  };

  const handleConfirm = () => {
    if (movieId) {
      deleteMutation.mutate(movieId);
    }
  };

  const displayTitle = movie?.altTitle ?? "";

  return (
    <Dialog
      open={!!movieId}
      onClose={handleClose}
      aria-labelledby="delete-movie-dialog-title"
      aria-describedby="delete-movie-dialog-description"
    >
      <DialogTitle id="delete-movie-dialog-title">
        {t("page.movies.delete.title")}
      </DialogTitle>
      <DialogContent>
        <DialogContentText id="delete-movie-dialog-description">
          {t("page.movies.delete.message", { title: displayTitle })}
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={deleteMutation.isPending}>
          {t("page.movies.delete.cancel")}
        </Button>
        <Button
          onClick={handleConfirm}
          color="error"
          variant="contained"
          disabled={deleteMutation.isPending}
        >
          {t("page.movies.delete.confirm")}
        </Button>
      </DialogActions>
    </Dialog>
  );
});

DeleteMovieDialog.displayName = "DeleteMovieDialog";

export default DeleteMovieDialog;
