import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

import type { auth } from "@app/auth";

import { env } from "~/env";

export const authClient = createAuthClient({
  baseURL: env.VITE_BACKEND_BASE_URL,
  basePath: "/auth",
  plugins: [inferAdditionalFields<typeof auth>()],
});
