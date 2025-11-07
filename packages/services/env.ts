import { createEnv } from "@t3-oss/env-core";
import { z } from "zod/v4";

export const env = createEnv({
  server: {
    REDIS_URL: z.string(),
    NODE_ENV: z.enum(["development", "production", "test"]),
    S3_ENDPOINT: z.string(),
    S3_ACCESS_KEY_ID: z.string(),
    S3_SECRET_ACCESS_KEY: z.string(),
    S3_REGION: z.string(),
    S3_FORCE_PATH_STYLE: z.coerce.boolean(),
    TMDB_API_KEY: z.string(),
    FRONTEND_BASE_URL: z.string(),
  },
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});
