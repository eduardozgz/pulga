import {
  CreateBucketCommand,
  HeadBucketCommand,
  S3Client,
} from "@aws-sdk/client-s3";

import logger from "@app/logger";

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

// Ensure all buckets exist at module initialization
async function ensureBucketExists(bucketName: string): Promise<void> {
  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucketName }));
  } catch (error) {
    if (error instanceof Error && error.name === "NotFound") {
      try {
        await s3.send(new CreateBucketCommand({ Bucket: bucketName }));
        logger.info(`Created bucket: ${bucketName}`);
      } catch (createError) {
        logger.error(`Failed to create bucket ${bucketName}:`, createError);
        throw createError;
      }
    } else {
      logger.error(`Failed to check bucket ${bucketName}:`, error);
      throw error;
    }
  }
}

await Promise.all(
  Object.values(Buckets).map((bucket) => ensureBucketExists(bucket)),
);
