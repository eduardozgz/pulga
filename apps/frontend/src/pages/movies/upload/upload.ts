import type { Upload } from "./upload-manager";
import { rawApi } from "~/lib/api";
import { calculateSHA256 } from "./calculateSHA256";

export interface UploadProgress {
  progress: number;
  bytesUploaded: number;
  totalBytes: number;
  uploadSpeed: number;
  timeRemaining: number;
}

export interface UploadCallbacks {
  onProgress?: (
    progress: Omit<UploadProgress, "uploadSpeed" | "timeRemaining">,
  ) => void;
  onStart?: () => void;
  onUploadIdCreated?: (uploadId: string) => void;
  onComplete?: () => void;
  onError?: (error: Error) => void;
}

// Upload configuration constants
export const UPLOAD_CHUNK_SIZE = 50 * 1024 * 1024; // 50MB chunks
export const UPLOAD_SPEED_SMOOTHING_FACTOR = 0.7; // Weight for moving average
export const PARALLEL_UPLOADS = 3; // Number of chunks to upload in parallel
export const CHUNK_START_DELAY_MS = 250; // Delay before starting each chunk upload

const performUpload = async (
  file: File,
  callbacks: UploadCallbacks = {},
  uploadId?: string,
  abortSignal?: AbortSignal,
): Promise<string> => {
  const { onProgress, onStart, onUploadIdCreated, onComplete, onError } =
    callbacks;

  try {
    // Check if already cancelled
    if (abortSignal?.aborted) {
      throw new Error("Upload cancelled");
    }

    onStart?.();

    // Step 1: Create or resume upload session
    let uploadedParts: number[] = [];

    if (uploadId) {
      // Resume existing upload
      const uploadStatus = await rawApi.uploads.get(uploadId);
      uploadedParts = uploadStatus.uploadedParts;
    } else {
      // Create new upload session
      const response = await rawApi.uploads.create(file.name);
      uploadId = response.id;
      // Notify that upload ID has been created
      onUploadIdCreated?.(uploadId);
    }

    // Check cancellation after network request
    if (abortSignal?.aborted) {
      throw new Error("Upload cancelled");
    }

    // At this point, uploadId is guaranteed to be defined
    if (!uploadId) {
      throw new Error("Upload ID not created");
    }

    // Create a const reference for type safety in closures
    const definedUploadId = uploadId;

    const totalChunks = Math.ceil(file.size / UPLOAD_CHUNK_SIZE);
    const totalBytes = file.size;
    const alreadyUploadedChunks = uploadedParts.length;

    // Report initial progress if resuming
    if (alreadyUploadedChunks > 0) {
      const initialProgress = (alreadyUploadedChunks / totalChunks) * 100;
      const initialBytesUploaded = Math.min(
        alreadyUploadedChunks * UPLOAD_CHUNK_SIZE,
        totalBytes,
      );

      onProgress?.({
        progress: initialProgress,
        bytesUploaded: initialBytesUploaded,
        totalBytes,
      });
    }

    // Step 2: Upload file in chunks (in parallel)
    let completedChunks = alreadyUploadedChunks;
    const chunkProgress = new Map<number, number>(); // Track progress per chunk

    // Helper to calculate total progress
    const calculateTotalProgress = () => {
      let totalChunkProgress = 0;
      for (const progress of chunkProgress.values()) {
        totalChunkProgress += progress / 100;
      }
      return ((completedChunks + totalChunkProgress) / totalChunks) * 100;
    };

    // Helper to upload a single chunk
    const uploadChunk = async (chunkIndex: number) => {
      // Check cancellation
      if (abortSignal?.aborted) {
        throw new Error("Upload cancelled");
      }

      const start = chunkIndex * UPLOAD_CHUNK_SIZE;
      const end = Math.min(start + UPLOAD_CHUNK_SIZE, file.size);
      const chunk = file.slice(start, end);

      // Calculate SHA256 for this chunk
      const sha256sum = await calculateSHA256(chunk);

      // Initialize chunk progress
      chunkProgress.set(chunkIndex, 0);

      // Upload the chunk with progress tracking
      await rawApi.uploads.uploadPart(
        definedUploadId,
        chunkIndex,
        chunk,
        sha256sum,
        (progress) => {
          chunkProgress.set(chunkIndex, progress);

          const totalProgress = calculateTotalProgress();
          const bytesUploaded = Math.floor((totalProgress / 100) * totalBytes);

          onProgress?.({
            progress: totalProgress,
            bytesUploaded,
            totalBytes,
          });
        },
        abortSignal,
      );

      // Remove from progress tracking after completion
      chunkProgress.delete(chunkIndex);
      completedChunks++;
    };

    // Get list of chunks that need to be uploaded
    const chunksToUpload: number[] = [];
    for (let i = 0; i < totalChunks; i++) {
      if (!uploadedParts.includes(i)) {
        chunksToUpload.push(i);
      }
    }

    // Upload chunks with controlled concurrency and staggered starts
    const uploadPromises: Promise<void>[] = [];
    let chunkIndex = 0;

    const startNextChunk = async () => {
      if (chunkIndex >= chunksToUpload.length) return;

      const currentChunk = chunksToUpload[chunkIndex];
      chunkIndex++;

      if (currentChunk === undefined) return;

      await uploadChunk(currentChunk);
    };

    // Start initial batch of uploads with staggered delays
    for (
      let i = 0;
      i < Math.min(PARALLEL_UPLOADS, chunksToUpload.length);
      i++
    ) {
      if (i > 0) {
        // Add delay before starting each subsequent chunk
        await new Promise((resolve) =>
          setTimeout(resolve, CHUNK_START_DELAY_MS),
        );
      }

      // Check cancellation
      if (abortSignal?.aborted) {
        throw new Error("Upload cancelled");
      }

      uploadPromises.push(
        startNextChunk().then(async () => {
          // When a chunk finishes, start the next one with a delay
          while (chunkIndex < chunksToUpload.length) {
            // Check cancellation
            if (abortSignal?.aborted) {
              throw new Error("Upload cancelled");
            }

            // Add delay before starting next chunk
            await new Promise((resolve) =>
              setTimeout(resolve, CHUNK_START_DELAY_MS),
            );

            await startNextChunk();
          }
        }),
      );
    }

    // Wait for all uploads to complete
    await Promise.all(uploadPromises);

    // Step 3: Complete the upload
    await rawApi.uploads.complete(definedUploadId);

    onProgress?.({
      progress: 100,
      bytesUploaded: totalBytes,
      totalBytes,
    });

    onComplete?.();

    return uploadId;
  } catch (error) {
    onError?.(error as Error);
    throw error;
  }
};

/**
 * React-specific wrapper that handles status reporting with speed and ETA calculations
 */
export const uploadFile = async (
  file: File,
  updateUpload: (
    update: Partial<Upload> | ((prev: Upload) => Partial<Upload>),
  ) => void,
  uploadId?: string,
  abortSignal?: AbortSignal,
): Promise<string> => {
  const uploadStartTime = Date.now();
  let lastUpdateTime = uploadStartTime;
  let lastBytesUploaded = 0;

  const result = await performUpload(
    file,
    {
      onStart: () => {
        updateUpload({
          status: {
            cancelRequested: false,
            isUploading: true,
            progress: 0,
            uploadSpeed: 0,
            timeRemaining: 0,
          },
        });
      },
      onUploadIdCreated: (id) => {
        updateUpload({ id });
      },
      onProgress: (progress) => {
        const now = Date.now();

        const timeDiff = (now - lastUpdateTime) / 1000; // seconds
        const bytesDiff = progress.bytesUploaded - lastBytesUploaded;
        const currentSpeed = bytesDiff / timeDiff;

        updateUpload((prev) => {
          // Smooth the speed with previous value (moving average)
          const smoothedSpeed =
            prev.status.uploadSpeed === 0
              ? currentSpeed
              : prev.status.uploadSpeed * UPLOAD_SPEED_SMOOTHING_FACTOR +
                currentSpeed * (1 - UPLOAD_SPEED_SMOOTHING_FACTOR);

          // Calculate ETA
          const remainingBytes = progress.totalBytes - progress.bytesUploaded;
          const eta = smoothedSpeed > 0 ? remainingBytes / smoothedSpeed : 0;

          return {
            status: {
              ...prev.status,
              progress: progress.progress,
              uploadSpeed: smoothedSpeed,
              timeRemaining: eta,
            },
          };
        });

        lastUpdateTime = now;
        lastBytesUploaded = progress.bytesUploaded;
      },
      onComplete: () => {
        updateUpload((prev) => ({
          status: {
            ...prev.status,
            isUploading: false,
          },
        }));
      },
      onError: () => {
        updateUpload((prev) => ({
          status: {
            ...prev.status,
            isUploading: false,
          },
        }));
      },
    },
    uploadId,
    abortSignal,
  );

  return result;
};
