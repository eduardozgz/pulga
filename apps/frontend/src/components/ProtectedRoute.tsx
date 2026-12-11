import { useEffect } from "react";
import { Box, CircularProgress, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Navigate } from "react-router";

import { hasPermission, Permission } from "@app/common/permissions";

import { authClient } from "~/lib/auth";
import NotAuthorized from "~/pages/not-authorized";
import { routes } from "~/routes";

const SESSION_RETRY_MS = 3000;

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredPermissions?: Permission[];
}

export const ProtectedRoute = ({
  children,
  requiredPermissions,
}: ProtectedRouteProps) => {
  const { t } = useTranslation();
  const { data: session, isPending, error, refetch } = authClient.useSession();

  // A signed-out user gets an empty session, not an error
  const serverDown = !!error && !session;
  useEffect(() => {
    if (!serverDown) return;

    const interval = setInterval(() => refetch(), SESSION_RETRY_MS);
    return () => clearInterval(interval);
  }, [serverDown, refetch]);

  if (isPending) {
    return null;
  }

  if (serverDown) {
    return (
      <Box className="flex h-screen grow flex-col items-center justify-center gap-4 p-10">
        <CircularProgress size={60} />
        <Typography className="text-center">
          {t("page.authentication.serverUnavailable")}
        </Typography>
      </Box>
    );
  }

  if (!session) {
    return <Navigate to={routes.login.$path()} />;
  }

  if (
    requiredPermissions &&
    !requiredPermissions.every((permission) =>
      hasPermission(session.user.permissions, Permission[permission]),
    )
  ) {
    return <NotAuthorized />;
  }

  return <>{children}</>;
};
