import { useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
} from "@mui/material";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useTypedSearchParams } from "react-router-typesafe-routes";

import { api } from "~/lib/api";
import { useNavigate } from "~/lib/navigation";
import { queryClient } from "~/lib/react-query";
import { showError } from "~/lib/showError";
import { routes } from "~/routes";

export default function CreateRoomDialog() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [{ movieId }] = useTypedSearchParams(routes.rooms.create);

  const createMutation = useMutation({
    ...api.rooms.create.mutationOptions()({
      onSuccess: (data) => {
        void queryClient.resetQueries({
          queryKey: api.rooms.getMany.queryKey({}),
        });
        void navigate(
          routes.rooms.details.$buildPath({ params: { id: data.id } }),
        );
      },
      onError: showError,
    }),
  });

  const handleClose = () => {
    if (!createMutation.isPending) {
      void navigate(routes.rooms.$path());
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      name,
      movieId: movieId ?? null,
    });
  };

  return (
    <Dialog open={true} onClose={handleClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle>{t("page.rooms.createDialog.title")}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label={t("page.rooms.createDialog.nameLabel")}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              fullWidth
              autoFocus
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} disabled={createMutation.isPending}>
            {t("page.rooms.createDialog.cancel")}
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={createMutation.isPending}
          >
            {t("page.rooms.createDialog.create")}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
