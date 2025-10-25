import { useEffect, useState } from "react";
import {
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
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { hasPermission, Permission } from "@app/common/permissions";

import PageBar from "~/components/PageBar";
import UserSettingsDialog from "~/components/UserSettingsDialog";
import { api } from "~/lib/api";
import { queryClient } from "~/lib/react-query";

export default function Users() {
  const { t } = useTranslation();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(0); // Reset to first page when search changes
    }, 300);

    return () => clearTimeout(timer);
  }, [search]);

  const usersQueryOptions = api.users.list.queryOptions(
    page,
    rowsPerPage,
    debouncedSearch || undefined,
  );
  const { data, isLoading, error } = useQuery(usersQueryOptions);

  const users = data?.data ?? [];
  const totalUsers = data?.pagination.total ?? 0;
  const totalPages = data?.pagination.totalPages ?? 0;

  // Prefetch the next page
  useEffect(() => {
    const nextPage = page + 1;
    if (nextPage < totalPages) {
      const nextPageOptions = api.users.list.queryOptions(
        nextPage,
        rowsPerPage,
        debouncedSearch || undefined,
      );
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
          <IconButton
            size="large"
            color="inherit"
            aria-label={t("page.users.settingsLabel")}
            onClick={() => setSettingsOpen(true)}
          >
            <SettingsIcon />
          </IconButton>
        </div>
      </div>

      <UserSettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

      <Box className="flex grow flex-col p-3">
        <TableContainer component={Paper} className="w-full">
          <Table className="table-fixed">
            <TableHead>
              <TableRow>
                <TableCell>{t("page.users.table.user")}</TableCell>
                <TableCell>{t("page.users.table.email")}</TableCell>
                <TableCell>{t("page.users.table.status")}</TableCell>
              </TableRow>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={3} className="p-0">
                    <LinearProgress />
                  </TableCell>
                </TableRow>
              )}
            </TableHead>
            <TableBody>
              {error && (
                <TableRow>
                  <TableCell colSpan={3}>
                    <Alert severity="error">{t("page.users.error")}</Alert>
                  </TableCell>
                </TableRow>
              )}

              {!error && users.length === 0 && !isLoading && (
                <TableRow>
                  <TableCell colSpan={3}>
                    <Alert severity="info">
                      {search
                        ? t("page.users.noSearchResults")
                        : t("page.users.noUsers")}
                    </Alert>
                  </TableCell>
                </TableRow>
              )}

              {!error &&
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
