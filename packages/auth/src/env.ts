import { createEnv } from "@t3-oss/env-core";
import { z } from "zod/v4";

export const env = createEnv({
  server: {
    NODE_ENV: z.enum(["development", "production", "test"]),
    // Required: without it, better-auth signs the sessions with a public
    // default secret.
    AUTH_SECRET: z.string({
      error:
        "AUTH_SECRET is not set. Generate one with: openssl rand -base64 32",
    }),
    BACKEND_BASE_URL: z.string(),
    FRONTEND_BASE_URL: z.string(),
    OAUTH2_DISCORD_CLIENT_ID: z.string().optional(),
    OAUTH2_DISCORD_CLIENT_SECRET: z.string().optional(),
    OAUTH2_GOOGLE_CLIENT_ID: z.string().optional(),
    OAUTH2_GOOGLE_CLIENT_SECRET: z.string().optional(),
  },
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});
