import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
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
import { useForm } from "@tanstack/react-form";
import { useMutation, useQuery } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { useTranslation } from "react-i18next";

import { api } from "~/lib/api";

export interface UserSettingsDialogRef {
  open: () => void;
}

const UserSettingsDialog = forwardRef<UserSettingsDialogRef>((_, ref) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  const { data: settings, isLoading } = useQuery({
    ...api.appSettings.get.queryOptions(),
    enabled: isOpen,
  });

  // Save mutation
  const saveMutation = useMutation(
    api.appSettings.update.mutationOptions()({
      onSuccess: () => {
        enqueueSnackbar(t("page.users.settings.saved"), {
          variant: "success",
        });
        setIsOpen(false);
      },
    }),
  );

  // Initialize form with TanStack Form
  const form = useForm({
    defaultValues: {
      userAutoActivationEnabled: false,
    },
    onSubmit: ({ value }) => {
      saveMutation.mutate({
        userAutoActivationEnabled: value.userAutoActivationEnabled,
      });
    },
  });

  // Update form when settings are loaded
  useEffect(() => {
    if (settings) {
      form.setFieldValue(
        "userAutoActivationEnabled",
        settings.userAutoActivationEnabled,
      );
    }
  }, [settings, form]);

  useImperativeHandle(ref, () => ({
    open: () => {
      setIsOpen(true);
    },
  }));

  const handleClose = () => {
    if (!saveMutation.isPending) {
      setIsOpen(false);
      // Reset form to initial state
      form.reset();
    }
  };

  return (
    <Dialog open={isOpen} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>{t("page.users.settings.title")}</DialogTitle>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void form.handleSubmit();
        }}
      >
        <DialogContent>
          {isLoading && (
            <div className="flex justify-center p-4">
              <CircularProgress />
            </div>
          )}

          {!isLoading && settings && (
            <FormGroup>
              <form.Field
                name="userAutoActivationEnabled"
                children={(field) => (
                  <>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={field.state.value}
                          onChange={(e) => field.handleChange(e.target.checked)}
                          onBlur={field.handleBlur}
                          disabled={saveMutation.isPending}
                        />
                      }
                      label={t("page.users.settings.userAutoActivation")}
                    />
                    <FormHelperText>
                      {t("page.users.settings.userAutoActivationDescription")}
                    </FormHelperText>
                  </>
                )}
              />
            </FormGroup>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} disabled={saveMutation.isPending}>
            {t("page.users.settings.cancel")}
          </Button>
          <form.Subscribe
            selector={(state) => [state.canSubmit, state.isSubmitting]}
            children={([canSubmit, isSubmitting]) => (
              <Button
                type="submit"
                variant="contained"
                disabled={isLoading || !canSubmit || isSubmitting}
              >
                {t("page.users.settings.save")}
              </Button>
            )}
          />
        </DialogActions>
      </form>
    </Dialog>
  );
});

UserSettingsDialog.displayName = "UserSettingsDialog";

export default UserSettingsDialog;
