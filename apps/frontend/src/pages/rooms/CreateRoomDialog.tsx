import { forwardRef, useImperativeHandle, useState } from "react";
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
import { useNavigate } from "react-router";

import { api } from "~/lib/api";
import { queryClient } from "~/lib/react-query";
import { showError } from "~/lib/showError";
import { routes } from "~/routes";

export interface CreateRoomDialogRef {
  open: () => void;
}

const CreateRoomDialog = forwardRef<CreateRoomDialogRef>((_props, ref) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState("");
  const navigate = useNavigate();
  useImperativeHandle(ref, () => ({
    open: () => {
      setName("");
      setIsOpen(true);
    },
  }));

  const createMutation = useMutation({
    ...api.rooms.create.mutationOptions()({
      onSuccess: (data) => {
        void queryClient.resetQueries({
          queryKey: api.rooms.getMany.queryKey({}),
        });
        void navigate(
          routes.rooms.details.$buildPath({ params: { id: data.id } }),
        );
        setIsOpen(false);
      },
      onError: showError,
    }),
  });

  const handleClose = () => {
    if (!createMutation.isPending) {
      setIsOpen(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      name,
      movieId: null,
    });
  };

  return (
    <Dialog open={isOpen} onClose={handleClose} maxWidth="sm" fullWidth>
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
});

CreateRoomDialog.displayName = "CreateRoomDialog";

export default CreateRoomDialog;
