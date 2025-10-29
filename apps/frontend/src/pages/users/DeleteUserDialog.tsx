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
import { useTranslation } from "react-i18next";

import { api } from "~/lib/api";
import { useAssertedSession } from "~/lib/useAssertedSession";

export interface DeleteUserDialogRef {
  askDeletion: (userId: string) => void;
}

const DeleteUserDialog = forwardRef<DeleteUserDialogRef>((_, ref) => {
  const { t } = useTranslation();
  const [userId, setUserId] = useState<string | null>(null);
  const session = useAssertedSession();

  // Check if the user is deleting themselves
  const isDeletingSelf = userId === session.user.id;

  // Fetch user data when userId is set (skip if deleting self)
  const { data: user } = useQuery({
    ...api.users.get.queryOptions(userId ?? ""),
    enabled: !!userId && !isDeletingSelf,
  });

  // Use deleteMe mutation if deleting self, otherwise use regular delete
  const deleteOtherMutation = useMutation(
    api.users.delete.mutationOptions()({
      onSuccess: () => {
        handleClose();
      },
    }),
  );

  const deleteSelfMutation = useMutation(
    api.users.deleteMe.mutationOptions()(),
  );

  const deleteMutation = isDeletingSelf
    ? deleteSelfMutation
    : deleteOtherMutation;

  useImperativeHandle(ref, () => ({
    askDeletion: (id: string) => {
      setUserId(id);
    },
  }));

  const handleClose = () => {
    setUserId(null);
  };

  const handleConfirm = () => {
    if (userId) {
      if (isDeletingSelf) {
        deleteSelfMutation.mutate();
      } else {
        deleteOtherMutation.mutate(userId);
      }
    }
  };

  const displayName = isDeletingSelf ? session.user.name : user?.name;

  return (
    <Dialog
      open={!!userId}
      onClose={handleClose}
      aria-labelledby="delete-user-dialog-title"
      aria-describedby="delete-user-dialog-description"
    >
      <DialogTitle id="delete-user-dialog-title">
        {t("page.users.delete.title")}
      </DialogTitle>
      <DialogContent>
        <DialogContentText id="delete-user-dialog-description">
          {t("page.users.delete.message", { name: displayName })}
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={deleteMutation.isPending}>
          {t("page.users.delete.cancel")}
        </Button>
        <Button
          onClick={handleConfirm}
          color="error"
          variant="contained"
          disabled={deleteMutation.isPending}
        >
          {t("page.users.delete.confirm")}
        </Button>
      </DialogActions>
    </Dialog>
  );
});

DeleteUserDialog.displayName = "DeleteUserDialog";

export default DeleteUserDialog;
