import { Navigate } from "react-router";

import { hasPermission, Permission } from "@app/common/permissions";

import { authClient } from "~/lib/auth";
import NotAuthorized from "~/pages/not-authorized";
import { routes } from "~/routes";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredPermissions?: Permission[];
}

export const ProtectedRoute = ({
  children,
  requiredPermissions,
}: ProtectedRouteProps) => {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return null;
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
