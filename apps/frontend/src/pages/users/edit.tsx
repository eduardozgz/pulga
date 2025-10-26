/* eslint-disable react-hooks/rules-of-hooks */
import { useEffect, useRef } from "react";
import { ArrowBack as ArrowBackIcon } from "@mui/icons-material";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  FormGroup,
  FormLabel,
  Stack,
  Switch,
  Typography,
} from "@mui/material";
import { useForm } from "@tanstack/react-form";
import { useMutation, useQuery } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useTypedParams } from "react-router-typesafe-routes";

import { hasPermission, Permission } from "@app/common/permissions";

import type { DeleteUserDialogRef } from "~/pages/users/DeleteUserDialog";
import PageBar from "~/components/PageBar";
import { api } from "~/lib/api";
import { queryClient } from "~/lib/react-query";
import DeleteUserDialog from "~/pages/users/DeleteUserDialog";
import { routes } from "~/routes";

export default function UserEdit() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useTypedParams(routes.users.edit);

  const deleteDialogRef = useRef<DeleteUserDialogRef>(null);

  if (!id) {
    void navigate(routes.users.$path());
    return null;
  }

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

  // Initialize form with TanStack Form
  const form = useForm({
    defaultValues: {
      permissions: 0,
    },
    onSubmit: ({ value }) => {
      saveMutation.mutate({
        permissions: value.permissions,
      });
    },
  });

  // Update form when user data is loaded
  useEffect(() => {
    if (user) {
      form.setFieldValue("permissions", user.permissions);
    }
  }, [user, form]);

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
          <CardContent>
            {isLoading && (
              <div className="flex justify-center p-4">
                <CircularProgress />
              </div>
            )}

            {error && (
              <Alert severity="error">{t("page.users.edit.loadError")}</Alert>
            )}

            {!isLoading && user && (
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
                      const isActive = hasPermission(
                        field.state.value,
                        Permission.BASIC,
                      );
                      const hasAdmin = hasPermission(
                        field.state.value,
                        Permission.ADMIN,
                      );

                      const handleToggleActive = () => {
                        if (isActive) {
                          // Remove BASIC permission (and all other permissions)
                          field.handleChange(0);
                        } else {
                          // Add BASIC permission
                          field.handleChange(
                            field.state.value | Permission.BASIC,
                          );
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
                                  disabled={saveMutation.isPending || hasAdmin}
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
                            <Typography
                              variant="caption"
                              color="text.secondary"
                            >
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
                      const isActive = hasPermission(
                        field.state.value,
                        Permission.BASIC,
                      );
                      const hasAdmin = hasPermission(
                        field.state.value,
                        Permission.ADMIN,
                      );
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
                                  disabled={saveMutation.isPending || !isActive}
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
                                  disabled={
                                    saveMutation.isPending ||
                                    !isActive ||
                                    hasAdmin
                                  }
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
                                  disabled={
                                    saveMutation.isPending ||
                                    !isActive ||
                                    hasAdmin
                                  }
                                />
                              }
                              label={t("page.users.edit.permission.processor")}
                            />
                          </FormGroup>
                          {hasAdmin && (
                            <Typography
                              variant="caption"
                              color="text.secondary"
                            >
                              {t("page.users.edit.adminNote")}
                            </Typography>
                          )}
                        </Box>
                      );
                    }}
                  />

                  {/* Action Buttons */}
                  <Stack
                    direction="row"
                    spacing={2}
                    justifyContent="space-between"
                  >
                    <Button
                      onClick={() =>
                        deleteDialogRef.current?.askDeletion(user.id)
                      }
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
                          disabled={
                            !canSubmit || (isSubmitting ?? false) || !isDirty
                          }
                        >
                          {t("page.users.edit.save")}
                        </Button>
                      )}
                    />
                  </Stack>
                </Stack>
              </form>
            )}
          </CardContent>
        </Card>
      </Box>
      <DeleteUserDialog ref={deleteDialogRef} />
    </>
  );
}
