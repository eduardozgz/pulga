import { useState } from "react";
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  FormGroup,
  FormHelperText,
  Switch,
} from "@mui/material";
import { useMutation, useQuery } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { useTranslation } from "react-i18next";

import { api } from "~/lib/api";

interface UserSettingsDialogProps {
  open: boolean;
  onClose: () => void;
}

export default function UserSettingsDialog({
  open,
  onClose,
}: UserSettingsDialogProps) {
  const { t } = useTranslation();
  const [userAutoActivationEnabled, setUserAutoActivationEnabled] = useState<
    boolean | null
  >(null);

  const { data: settings, isLoading } = useQuery(
    api.appSettings.get.queryOptions(),
  );

  // Use local state if modified, otherwise fall back to fetched value
  const currentValue =
    userAutoActivationEnabled ?? settings?.userAutoActivationEnabled ?? false;

  // Save mutation
  const saveMutation = useMutation(
    api.appSettings.update.mutationOptions()({
      onSuccess: () => {
        enqueueSnackbar(t("page.users.settings.saved"), {
          variant: "success",
        });
      },
    }),
  );

  const handleSave = () => {
    saveMutation.mutate({
      userAutoActivationEnabled: currentValue,
    });
  };

  const handleClose = () => {
    if (!saveMutation.isPending) {
      onClose();
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>{t("page.users.settings.title")}</DialogTitle>
      <DialogContent>
        {isLoading && (
          <div className="flex justify-center p-4">
            <CircularProgress />
          </div>
        )}

        {!isLoading && settings && (
          <FormGroup>
            <FormControlLabel
              control={
                <Switch
                  checked={currentValue}
                  onChange={(e) =>
                    setUserAutoActivationEnabled(e.target.checked)
                  }
                  disabled={saveMutation.isPending}
                />
              }
              label={t("page.users.settings.userAutoActivation")}
            />
            <FormHelperText>
              {t("page.users.settings.userAutoActivationDescription")}
            </FormHelperText>
          </FormGroup>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={saveMutation.isPending}>
          {t("page.users.settings.cancel")}
        </Button>
        <Button
          onClick={handleSave}
          variant="contained"
          disabled={isLoading || saveMutation.isPending}
        >
          {t("page.users.settings.save")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
