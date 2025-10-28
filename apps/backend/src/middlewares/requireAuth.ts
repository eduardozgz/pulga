import type { NextFunction, Request, Response } from "express";

import { auth } from "@app/auth";
import { KnownError } from "@app/common/errors";
import { hasPermission, Permission } from "@app/common/permissions";

export const requireAuth =
  (requireAnyPermissions?: Permission[]) =>
  (req: Request, res: Response, next: NextFunction) => {
    auth.api
      .getSession({
        headers: req.headers,
      })
      .then((session) => {
        if (!session) {
          return res
            .status(401)
            .json({ error: new KnownError("UNAUTHORIZED").message });
        }

        if (
          requireAnyPermissions &&
          !requireAnyPermissions.some((permission) =>
            hasPermission(session.user.permissions, Permission[permission]),
          )
        ) {
          return res
            .status(403)
            .json({ error: new KnownError("FORBIDDEN").message });
        }

        req.session = session;
        next();
      })
      .catch((error) => {
        next(error);
      });
  };
