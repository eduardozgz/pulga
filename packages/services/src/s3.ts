import { S3Client } from "@aws-sdk/client-s3";

import { env } from "../env";

export const Buckets = {
  UPLOADS: "uploads",
  HLS: "hls",
} as const;

export const s3 = new S3Client({
  endpoint: env.S3_ENDPOINT,
  region: env.S3_REGION,
  credentials: {
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
  },
  forcePathStyle: env.S3_FORCE_PATH_STYLE,
  // Increase timeouts for slow consumers
  requestHandler: {
    requestTimeout: 300000, // 5 minutes
    httpsAgent: {
      timeout: 300000, // 5 minutes
    },
  },
});
