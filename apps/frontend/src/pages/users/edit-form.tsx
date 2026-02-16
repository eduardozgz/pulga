import { useRef } from "react";
import {
  Avatar,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  FormGroup,
  FormLabel,
  Stack,
  Switch,
  Typography,
} from "@mui/material";
import { useForm, useStore } from "@tanstack/react-form";
import { useTranslation } from "react-i18next";

import type { User, UserUpdate } from "@app/common/schemas/user";
import { hasPermission, Permission } from "@app/common/permissions";

import type { DeleteUserDialogRef } from "~/pages/users/DeleteUserDialog";
import { useConfirmOnLeave } from "~/lib/navigation";
import DeleteUserDialog from "~/pages/users/DeleteUserDialog";

interface EditForm {
  user: User;
  onSubmit: (value: UserUpdate) => Promise<User>;
}

export function EditForm({ user, onSubmit }: EditForm) {
  const { t } = useTranslation();
  const form = useForm({
    defaultValues: user,
    onSubmit: async ({ value, formApi }) => {
      formApi.reset(await onSubmit(value));
    },
  });

  const deleteDialogRef = useRef<DeleteUserDialogRef>(null);

  const isDirty = useStore(form.store, (state) => state.isDirty);
  const isSubmitting = useStore(form.store, (state) => state.isSubmitting);
  useConfirmOnLeave(isDirty || isSubmitting);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void form.handleSubmit();
      }}
    >
      <Stack spacing={3}>
        {/* User Info Section */}
        <Stack direction="row" spacing={2} alignItems="center">
          <Avatar
            src={user.image ?? undefined}
            alt={user.name}
            className="h-16 w-16"
            sx={{ width: 64, height: 64 }}
          >
            {user.name.charAt(0).toUpperCase()}
          </Avatar>
          <Stack>
            <Typography variant="h6">{user.name}</Typography>
            <Typography variant="body2" color="text.secondary">
              {user.email}
            </Typography>
          </Stack>
        </Stack>

        {/* Account Status Section */}
        <form.Field
          name="permissions"
          children={(field) => {
            const isActive = hasPermission(field.state.value, Permission.BASIC);
            const hasAdmin = hasPermission(field.state.value, Permission.ADMIN);

            const handleToggleActive = () => {
              if (isActive) {
                // Remove BASIC permission (and all other permissions)
                field.handleChange(0);
              } else {
                // Add BASIC permission
                field.handleChange(field.state.value | Permission.BASIC);
              }
            };

            return (
              <Box>
                <FormLabel component="legend">
                  {t("page.users.edit.accountStatus")}
                </FormLabel>
                <FormGroup>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={isActive}
                        onChange={handleToggleActive}
                        onBlur={field.handleBlur}
                        disabled={isSubmitting || hasAdmin}
                        color={isActive ? "success" : "default"}
                      />
                    }
                    label={
                      isActive
                        ? t("page.users.edit.accountActive")
                        : t("page.users.edit.accountInactive")
                    }
                  />
                </FormGroup>
                {hasAdmin && (
                  <Typography variant="caption" color="text.secondary">
                    {t("page.users.edit.adminActiveNote")}
                  </Typography>
                )}
              </Box>
            );
          }}
        />

        {/* Permissions Section */}
        <form.Field
          name="permissions"
          children={(field) => {
            const isActive = hasPermission(field.state.value, Permission.BASIC);
            const hasAdmin = hasPermission(field.state.value, Permission.ADMIN);
            const hasUploader = hasPermission(
              field.state.value,
              Permission.UPLOADER,
            );
            const hasProcessor = hasPermission(
              field.state.value,
              Permission.PROCESSOR,
            );

            const handleTogglePermission = (permission: number) => {
              const newPermissions = field.state.value ^ permission;
              field.handleChange(newPermissions);
            };

            return (
              <Box>
                <FormLabel component="legend">
                  {t("page.users.edit.permissions")}
                </FormLabel>
                <FormGroup>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={hasAdmin}
                        onChange={() =>
                          handleTogglePermission(Permission.ADMIN)
                        }
                        onBlur={field.handleBlur}
                        disabled={isSubmitting || !isActive}
                      />
                    }
                    label={t("page.users.edit.permission.admin")}
                  />
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={hasUploader}
                        onChange={() =>
                          handleTogglePermission(Permission.UPLOADER)
                        }
                        onBlur={field.handleBlur}
                        disabled={isSubmitting || !isActive || hasAdmin}
                      />
                    }
                    label={t("page.users.edit.permission.uploader")}
                  />
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={hasProcessor}
                        onChange={() =>
                          handleTogglePermission(Permission.PROCESSOR)
                        }
                        onBlur={field.handleBlur}
                        disabled={isSubmitting || !isActive || hasAdmin}
                      />
                    }
                    label={t("page.users.edit.permission.processor")}
                  />
                </FormGroup>
                {hasAdmin && (
                  <Typography variant="caption" color="text.secondary">
                    {t("page.users.edit.adminNote")}
                  </Typography>
                )}
              </Box>
            );
          }}
        />

        {/* Action Buttons */}
        <Stack direction="row" spacing={2} justifyContent="space-between">
          <DeleteUserDialog ref={deleteDialogRef} />
          <Button
            onClick={() => deleteDialogRef.current?.askDeletion(user.id)}
            variant="contained"
            color="error"
          >
            {t("page.users.delete.confirm")}
          </Button>
          <form.Subscribe
            selector={(state) => [
              state.canSubmit,
              state.isSubmitting,
              state.isDirty,
            ]}
            children={([canSubmit, isSubmitting, isDirty]) => (
              <Button
                type="submit"
                variant="contained"
                disabled={!canSubmit || (isSubmitting ?? false) || !isDirty}
              >
                {t("page.users.edit.save")}
              </Button>
            )}
          />
        </Stack>
      </Stack>
    </form>
  );
}
