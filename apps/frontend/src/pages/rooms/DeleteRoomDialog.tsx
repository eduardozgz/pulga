import { forwardRef, useImperativeHandle, useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { api } from "~/lib/api";
import { queryClient } from "~/lib/react-query";
import { showError } from "~/lib/showError";

export interface DeleteRoomDialogRef {
  askDeletion: (roomId: string) => void;
}

const DeleteRoomDialog = forwardRef<DeleteRoomDialogRef>((_props, ref) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [roomId, setRoomId] = useState<string | null>(null);

  useImperativeHandle(ref, () => ({
    askDeletion: (id: string) => {
      setRoomId(id);
      setIsOpen(true);
    },
  }));

  const deleteMutation = useMutation(
    api.rooms.delete.mutationOptions()({
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: ["rooms", "getMany"] });
        setIsOpen(false);
      },
      onError: showError,
    }),
  );

  const handleClose = () => {
    if (!deleteMutation.isPending) {
      setIsOpen(false);
      setRoomId(null);
    }
  };

  const handleDelete = () => {
    if (roomId) {
      deleteMutation.mutate(roomId, undefined);
    }
  };

  return (
    <Dialog open={isOpen} onClose={handleClose}>
      <DialogTitle>{t("page.rooms.deleteDialog.title")}</DialogTitle>
      <DialogContent>
        <DialogContentText>
          {t("page.rooms.deleteDialog.message")}
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={deleteMutation.isPending}>
          {t("page.rooms.deleteDialog.cancel")}
        </Button>
        <Button
          onClick={handleDelete}
          color="error"
          variant="contained"
          disabled={deleteMutation.isPending}
        >
          {t("page.rooms.deleteDialog.delete")}
        </Button>
      </DialogActions>
    </Dialog>
  );
});

DeleteRoomDialog.displayName = "DeleteRoomDialog";

export default DeleteRoomDialog;
