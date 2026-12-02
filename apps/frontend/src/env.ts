import { createEnv } from "@t3-oss/env-core";
import { z } from "zod/v4";

export const env = createEnv({
  server: {
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
  },

  clientPrefix: "VITE_",
  client: {
    // Required, with no default. The build stops if it is not set (see
    // vite.config.ts), because a default gives a build that calls a wrong
    // address.
    VITE_BACKEND_BASE_URL: z.string().min(1),
    // The origin of the page is always the address of the frontend.
    VITE_FRONTEND_BASE_URL: z.string().default(window.location.origin),
  },

  runtimeEnv: import.meta.env,
  skipValidation: !!import.meta.env.SKIP_ENV_VALIDATION,
  emptyStringAsUndefined: true,
});
