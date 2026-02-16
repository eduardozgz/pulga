import { useEffect, useRef, useState } from "react";
import {
  Delete as DeleteIcon,
  Edit as EditIcon,
  Search as SearchIcon,
  Settings as SettingsIcon,
} from "@mui/icons-material";
import {
  Alert,
  Avatar,
  Box,
  Chip,
  IconButton,
  InputAdornment,
  LinearProgress,
  Paper,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useDebounceValue } from "usehooks-ts";

import { hasPermission, Permission } from "@app/common/permissions";

import type { DeleteUserDialogRef } from "~/pages/users/DeleteUserDialog";
import type { UserSettingsDialogRef } from "~/pages/users/UserSettingsDialog";
import PageBar from "~/components/PageBar";
import { api } from "~/lib/api";
import { useNavigate } from "~/lib/navigation";
import { queryClient } from "~/lib/react-query";
import DeleteUserDialog from "~/pages/users/DeleteUserDialog";
import UserSettingsDialog from "~/pages/users/UserSettingsDialog";
import { routes } from "~/routes";

export default function Users() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounceValue(search, 300);

  const deleteDialogRef = useRef<DeleteUserDialogRef>(null);
  const settingsDialogRef = useRef<UserSettingsDialogRef>(null);

  // Reset to first page when search changes
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPage(0);
  }, [debouncedSearch]);

  const usersQueryOptions = api.users.list.queryOptions({
    page,
    limit: rowsPerPage,
    search: debouncedSearch || undefined,
  });
  const { data, isLoading, error } = useQuery(usersQueryOptions);

  const users = data?.data ?? [];
  const totalUsers = data?.pagination.total ?? 0;
  const totalPages = data?.pagination.totalPages ?? 0;

  // Prefetch the next page
  useEffect(() => {
    const nextPage = page + 1;
    if (nextPage < totalPages) {
      const nextPageOptions = api.users.list.queryOptions({
        page: nextPage,
        limit: rowsPerPage,
        search: debouncedSearch || undefined,
      });
      void queryClient.prefetchQuery(nextPageOptions);
    }
  }, [page, rowsPerPage, totalPages, debouncedSearch]);

  const handleChangePage = (_event: unknown, newPage: number) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  return (
    <>
      <PageBar title={t("page.users.title")} />
      <div className="flex items-center justify-between gap-2 px-3 pt-2">
        <TextField
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          label={t("page.users.searchLabel")}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
            },
          }}
        />
        <div>
          <Tooltip title={t("page.users.settingsLabel")}>
            <IconButton
              size="large"
              color="inherit"
              aria-label={t("page.users.settingsLabel")}
              onClick={() => settingsDialogRef.current?.open()}
            >
              <SettingsIcon />
            </IconButton>
          </Tooltip>
        </div>
      </div>

      <UserSettingsDialog ref={settingsDialogRef} />
      <DeleteUserDialog ref={deleteDialogRef} />

      <Box className="flex grow flex-col p-3">
        <TableContainer component={Paper} className="w-full">
          <Table className="table-fixed">
            <TableHead>
              <TableRow>
                <TableCell>{t("page.users.table.user")}</TableCell>
                <TableCell>{t("page.users.table.email")}</TableCell>
                <TableCell>{t("page.users.table.status")}</TableCell>
                <TableCell>{t("page.users.table.actions")}</TableCell>
              </TableRow>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={4} className="p-0">
                    <LinearProgress />
                  </TableCell>
                </TableRow>
              )}
            </TableHead>
            <TableBody>
              {error && (
                <TableRow>
                  <TableCell colSpan={4}>
                    <Alert severity="error">{t("page.users.error")}</Alert>
                  </TableCell>
                </TableRow>
              )}

              {!error && users.length === 0 && !isLoading && (
                <TableRow>
                  <TableCell colSpan={4}>
                    <Alert severity="info">
                      {search
                        ? t("page.users.noSearchResults")
                        : t("page.users.noUsers")}
                    </Alert>
                  </TableCell>
                </TableRow>
              )}

              {isLoading &&
                Array.from({ length: rowsPerPage }).map((_, index) => (
                  <TableRow key={`skeleton-${index}`}>
                    <TableCell>
                      <Stack
                        direction="row"
                        spacing={2}
                        alignItems="center"
                        className="flex flex-row items-center gap-2"
                      >
                        <Skeleton variant="circular" width={40} height={40} />
                        <Skeleton variant="text" width={120} />
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Skeleton variant="text" width={180} />
                    </TableCell>
                    <TableCell>
                      <Skeleton variant="rounded" width={70} height={24} />
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={1}>
                        <Skeleton variant="circular" width={32} height={32} />
                        <Skeleton variant="circular" width={32} height={32} />
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}

              {!error &&
                !isLoading &&
                users.map((user) => {
                  const isActive = hasPermission(
                    user.permissions,
                    Permission.BASIC,
                  );

                  return (
                    <TableRow key={user.id}>
                      <TableCell className="max-w-0 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">
                        <Stack
                          direction="row"
                          spacing={2}
                          alignItems="center"
                          className="flex flex-row items-center gap-2"
                        >
                          <Avatar
                            src={user.image ?? undefined}
                            alt={user.name}
                            className="h-10 w-10"
                          >
                            {user.name.charAt(0).toUpperCase()}
                          </Avatar>
                          <Typography
                            variant="body1"
                            className="overflow-hidden text-ellipsis whitespace-nowrap"
                          >
                            {user.name}
                          </Typography>
                        </Stack>
                      </TableCell>
                      <TableCell className="max-w-0 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          className="overflow-hidden text-ellipsis whitespace-nowrap"
                        >
                          {user.email}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={
                            isActive
                              ? t("page.users.table.active")
                              : t("page.users.table.inactive")
                          }
                          color={isActive ? "success" : "default"}
                          size="small"
                        />
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={1}>
                          <Tooltip title={t("page.users.table.edit")}>
                            <IconButton
                              size="small"
                              onClick={() =>
                                navigate(
                                  routes.users.edit.$buildPath({
                                    params: { id: user.id },
                                  }),
                                )
                              }
                            >
                              <EditIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title={t("page.users.table.delete")}>
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() =>
                                deleteDialogRef.current?.askDeletion(user.id)
                              }
                            >
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  );
                })}
            </TableBody>
          </Table>
          <TablePagination
            rowsPerPageOptions={[5, 10, 25, 50]}
            component="div"
            count={totalUsers}
            rowsPerPage={rowsPerPage}
            page={page}
            onPageChange={handleChangePage}
            onRowsPerPageChange={handleChangeRowsPerPage}
          />
        </TableContainer>
      </Box>
    </>
  );
}
