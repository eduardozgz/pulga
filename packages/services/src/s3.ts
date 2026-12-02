import {
  CreateBucketCommand,
  HeadBucketCommand,
  S3Client,
} from "@aws-sdk/client-s3";

import logger from "@app/logger";

import type { S3Connection } from "./lib/s3-url";
import { env } from "../env";

const createClient = (connection: S3Connection) =>
  new S3Client({
    endpoint: connection.endpoint,
    region: connection.region,
    credentials: {
      accessKeyId: connection.accessKeyId,
      secretAccessKey: connection.secretAccessKey,
    },
    forcePathStyle: connection.forcePathStyle,
    // Increase timeouts for slow consumers
    requestHandler: {
      requestTimeout: 300000, // 5 minutes
      httpsAgent: {
        timeout: 300000, // 5 minutes
      },
    },
  });

// Each bucket has its own connection URL. The two buckets can be on
// different S3 providers.
export const storage = {
  uploads: {
    client: createClient(env.S3_UPLOADS_URL),
    bucket: env.S3_UPLOADS_URL.bucket,
  },
  hls: {
    client: createClient(env.S3_HLS_URL),
    bucket: env.S3_HLS_URL.bucket,
    publicBaseUrl: env.S3_HLS_BUCKET_PUBLIC_BASE_URL,
  },
} as const;

// Ensure all buckets exist at module initialization
async function ensureBucketExists(
  s3: S3Client,
  bucketName: string,
): Promise<void> {
  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucketName }));
  } catch (error) {
    if (error instanceof Error && error.name === "NotFound") {
      try {
        await s3.send(new CreateBucketCommand({ Bucket: bucketName }));
        logger.info(`Created bucket: ${bucketName}`);
      } catch (createError) {
        // The backend, the worker and gc start at the same time, and each one
        // creates the missing buckets.
        if (
          createError instanceof Error &&
          createError.name === "BucketAlreadyOwnedByYou"
        ) {
          return;
        }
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
  Object.values(storage).map(({ client, bucket }) =>
    ensureBucketExists(client, bucket),
  ),
);
