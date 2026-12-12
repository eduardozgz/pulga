import { createEnv } from "@t3-oss/env-core";
import { z } from "zod/v4";

import { publicBaseUrlSchema, s3UrlSchema } from "./src/lib/s3-url";

export const env = createEnv({
  server: {
    REDIS_URL: z.string(),
    NODE_ENV: z.enum(["development", "production", "test"]),
    S3_UPLOADS_URL: s3UrlSchema,
    S3_HLS_URL: s3UrlSchema,
    S3_HLS_BUCKET_PUBLIC_BASE_URL: publicBaseUrlSchema,
    TMDB_API_KEY: z.string(),
    FFMPEG_ENCODER: z
      .enum(["libx264", "h264_videotoolbox", "h264_nvenc", "h264_vaapi"])
      .optional(),
    WORKER_MAX_TRANSCODING_JOBS_CONCURRENCY: z.coerce
      .number()
      .int()
      .min(1)
      .default(1),
  },
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});
