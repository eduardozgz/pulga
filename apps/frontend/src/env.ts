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
    VITE_BACKEND_BASE_URL: z.string().min(1),
    // The origin of the page is always the address of the frontend.
    VITE_FRONTEND_BASE_URL: z.string().default(window.location.origin),
  },

  runtimeEnv: {
    ...import.meta.env,
    // The container image writes its backend address in /config.js when it
    // starts. The value of the build is for development.
    VITE_BACKEND_BASE_URL:
      window.__PULGA_CONFIG__?.backendBaseUrl ??
      import.meta.env.VITE_BACKEND_BASE_URL,
  },
  skipValidation: !!import.meta.env.SKIP_ENV_VALIDATION,
  emptyStringAsUndefined: true,
});
