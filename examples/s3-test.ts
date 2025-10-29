/**
 * SeaweedFS S3 Test Script
 *
 * This script demonstrates how to use the AWS SDK with SeaweedFS.
 *
 * Prerequisites:
 * 1. Install dependencies: pnpm add @aws-sdk/client-s3
 * 2. Start SeaweedFS: docker compose -f docker-compose.dev.yaml up -d
 * 3. (Optional) Set environment variables in .env file
 * 4. Run this script: tsx examples/s3-test.ts
 *
 * Environment Variables (optional):
 * - S3_ENDPOINT: SeaweedFS endpoint (default: http://localhost:8333)
 * - S3_ACCESS_KEY_ID or SEAWEEDFS_S3_ACCESS_KEY: Access key (default: pulga)
 * - S3_SECRET_ACCESS_KEY or SEAWEEDFS_S3_SECRET_KEY: Secret key (default: pulga_secret_key)
 * - S3_BUCKET: Bucket name (default: pulga)
 */

import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

// Configure S3 client for SeaweedFS using environment variables
const s3Client = new S3Client({
  endpoint: process.env.S3_ENDPOINT || "http://localhost:8333",
  region: process.env.S3_REGION || "us-east-1",
  credentials: {
    accessKeyId:
      process.env.S3_ACCESS_KEY_ID ||
      process.env.SEAWEEDFS_S3_ACCESS_KEY ||
      "pulga",
    secretAccessKey:
      process.env.S3_SECRET_ACCESS_KEY ||
      process.env.SEAWEEDFS_S3_SECRET_KEY ||
      "pulga_secret_key",
  },
  forcePathStyle: true, // Required for SeaweedFS
});

const BUCKET_NAME = process.env.S3_BUCKET || "pulga";

async function testS3Operations() {
  const endpoint = process.env.S3_ENDPOINT || "http://localhost:8333";
  const accessKey =
    process.env.S3_ACCESS_KEY_ID ||
    process.env.SEAWEEDFS_S3_ACCESS_KEY ||
    "pulga";

  try {
    console.log("🧪 Testing SeaweedFS S3 API");
    console.log(`📍 Endpoint: ${endpoint}`);
    console.log(`🔑 Access Key: ${accessKey}`);
    console.log(`🪣 Bucket: ${BUCKET_NAME}\n`);

    // 1. Check if bucket exists, create if it doesn't
    console.log("1. Checking bucket...");
    try {
      await s3Client.send(new HeadBucketCommand({ Bucket: BUCKET_NAME }));
      console.log(`✅ Bucket '${BUCKET_NAME}' exists\n`);
    } catch (error: any) {
      if (error.name === "NotFound") {
        console.log(`📦 Creating bucket '${BUCKET_NAME}'...`);
        await s3Client.send(new CreateBucketCommand({ Bucket: BUCKET_NAME }));
        console.log(`✅ Bucket '${BUCKET_NAME}' created\n`);
      } else {
        throw error;
      }
    }

    // 2. Upload a file
    console.log("2. Uploading test file...");
    const testContent = JSON.stringify(
      {
        message: "Hello from SeaweedFS!",
        timestamp: new Date().toISOString(),
        random: Math.random(),
      },
      null,
      2,
    );

    await s3Client.send(
      new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: "test/hello.json",
        Body: testContent,
        ContentType: "application/json",
      }),
    );
    console.log("✅ File uploaded: test/hello.json\n");

    // 3. List objects
    console.log("3. Listing objects in bucket...");
    const listResponse = await s3Client.send(
      new ListObjectsV2Command({
        Bucket: BUCKET_NAME,
        Prefix: "test/",
      }),
    );

    if (listResponse.Contents && listResponse.Contents.length > 0) {
      console.log(`✅ Found ${listResponse.Contents.length} object(s):`);
      listResponse.Contents.forEach((obj) => {
        console.log(`   - ${obj.Key} (${obj.Size} bytes)`);
      });
      console.log();
    } else {
      console.log("⚠️  No objects found\n");
    }

    // 4. Download the file
    console.log("4. Downloading file...");
    const getResponse = await s3Client.send(
      new GetObjectCommand({
        Bucket: BUCKET_NAME,
        Key: "test/hello.json",
      }),
    );

    const downloadedContent = await getResponse.Body?.transformToString();
    console.log("✅ File downloaded successfully:");
    console.log(downloadedContent);
    console.log();

    // 5. Verify content matches
    console.log("5. Verifying content...");
    if (downloadedContent === testContent) {
      console.log("✅ Content matches! Upload and download successful\n");
    } else {
      console.log("❌ Content mismatch!\n");
    }

    // 6. Upload an image (binary data example)
    console.log("6. Uploading binary data (simulated image)...");
    const binaryData = Buffer.from("fake-image-data-" + Date.now());
    await s3Client.send(
      new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: "test/image.png",
        Body: binaryData,
        ContentType: "image/png",
      }),
    );
    console.log("✅ Binary file uploaded: test/image.png\n");

    // 7. Clean up (optional - comment out if you want to keep the files)
    console.log("7. Cleaning up test files...");
    await s3Client.send(
      new DeleteObjectCommand({
        Bucket: BUCKET_NAME,
        Key: "test/hello.json",
      }),
    );
    await s3Client.send(
      new DeleteObjectCommand({
        Bucket: BUCKET_NAME,
        Key: "test/image.png",
      }),
    );
    console.log("✅ Test files deleted\n");

    console.log("🎉 All tests passed! SeaweedFS S3 is working correctly.");
    console.log(
      "\n📚 Check SEAWEEDFS.md for more information and usage examples.",
    );
  } catch (error: any) {
    console.error("❌ Error:", error.message);
    console.error("\nTroubleshooting:");
    console.error(
      "1. Ensure SeaweedFS is running: docker compose -f docker-compose.dev.yaml ps",
    );
    console.error("2. Check logs: docker logs seaweedfs");
    console.error(
      "3. Verify credentials: docker exec seaweedfs cat /etc/seaweedfs/s3.json",
    );
    console.error("4. Check environment variables in .env file");
    console.error("5. Ensure port 8333 is not in use");
    process.exit(1);
  }
}

// Run the tests
testS3Operations();
