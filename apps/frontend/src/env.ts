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
    VITE_BACKEND_BASE_URL: z.string().default("http://localhost:3000"),
    VITE_FRONTEND_BASE_URL: z.string().default("http://localhost:5173"),
  },

  runtimeEnv: import.meta.env,
  skipValidation: !!import.meta.env.SKIP_ENV_VALIDATION,
  emptyStringAsUndefined: true,
});
