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
export const PARALLEL_UPLOADS = 3; // Number of chunks to upload in parallel
export const CHUNK_START_DELAY_MS = 250; // Delay before starting each chunk upload
export const UPLOAD_STATUS_INTERVAL_MS = 1000; // How often the card is updated
export const UPLOAD_SPEED_WINDOW_MS = 10_000; // Speed = bytes sent in this time
export const UPLOAD_SPEED_MIN_WINDOW_MS = 3000; // No speed before this time
export const PART_MAX_ATTEMPTS = 5; // How many times one part is sent before the upload stops
export const PART_RETRY_FIRST_DELAY_MS = 1000; // Wait before the first retry. Each next wait is double.

const performUpload = async (
  file: File,
  callbacks: UploadCallbacks = {},
  uploadId?: string,
  abortSignal?: AbortSignal,
): Promise<string> => {
  const { onProgress, onStart, onUploadIdCreated, onComplete, onError } =
    callbacks;

  // Aborted by a cancel of the caller, and when the upload stops with an
  // error, so that the other parts stop being sent
  const stopController = new AbortController();
  const stop = () => stopController.abort();
  abortSignal?.addEventListener("abort", stop);
  if (abortSignal?.aborted) stop();
  const signal = stopController.signal;
  // A function, because a cancel can come between two checks
  const isStopped = () => signal.aborted;

  try {
    // Check if already cancelled
    if (isStopped()) {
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
    if (isStopped()) {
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
    const chunkSize = (index: number) =>
      Math.min(UPLOAD_CHUNK_SIZE, totalBytes - index * UPLOAD_CHUNK_SIZE);

    // Bytes of the chunks that the server has, and of the chunks in flight
    let completedBytes = uploadedParts.reduce(
      (sum, i) => sum + chunkSize(i),
      0,
    );
    const chunkBytesSent = new Map<number, number>();

    const reportProgress = () => {
      let bytesUploaded = completedBytes;
      for (const bytes of chunkBytesSent.values()) {
        bytesUploaded += bytes;
      }
      onProgress?.({
        progress: (bytesUploaded / totalBytes) * 100,
        bytesUploaded,
        totalBytes,
      });
    };

    // Report initial progress if resuming
    if (uploadedParts.length > 0) {
      reportProgress();
    }

    // Step 2: Upload file in chunks (in parallel)
    // Helper to upload a single chunk
    const uploadChunk = async (chunkIndex: number) => {
      // Check cancellation
      if (isStopped()) {
        throw new Error("Upload cancelled");
      }

      const start = chunkIndex * UPLOAD_CHUNK_SIZE;
      const end = Math.min(start + UPLOAD_CHUNK_SIZE, file.size);
      const chunk = file.slice(start, end);

      // Calculate SHA256 for this chunk
      const sha256sum = await calculateSHA256(chunk);

      // Upload the chunk with progress tracking. An attempt that got no answer
      // or a server error, for example while the backend restarts, is tried
      // again after a short wait. So is a part that arrived damaged (422).
      // Another answer, like 404 after a delete, would not change.
      for (let attempt = 1; ; attempt++) {
        try {
          await rawApi.uploads.uploadPart(
            definedUploadId,
            chunkIndex,
            chunk,
            sha256sum,
            (progress) => {
              chunkBytesSent.set(chunkIndex, (progress / 100) * chunk.size);
              reportProgress();
            },
            signal,
          );
          break;
        } catch (error) {
          const status =
            error instanceof Error && "status" in error ? error.status : null;
          const canRetry =
            typeof status === "number" &&
            (status === 0 || status >= 500 || status === 422);
          if (!canRetry || isStopped() || attempt >= PART_MAX_ATTEMPTS)
            throw error;

          // The bytes of the failed attempt are sent again
          chunkBytesSent.delete(chunkIndex);
          reportProgress();
          const delay = PART_RETRY_FIRST_DELAY_MS * 2 ** (attempt - 1);
          await new Promise((resolve) => setTimeout(resolve, delay));

          if (isStopped()) {
            throw new Error("Upload cancelled");
          }
        }
      }

      // Remove from progress tracking after completion
      chunkBytesSent.delete(chunkIndex);
      completedBytes += chunk.size;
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
      if (isStopped()) {
        throw new Error("Upload cancelled");
      }

      uploadPromises.push(
        startNextChunk().then(async () => {
          // When a chunk finishes, start the next one with a delay
          while (chunkIndex < chunksToUpload.length) {
            // Check cancellation
            if (isStopped()) {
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
    stop();
    onError?.(error as Error);
    throw error;
  } finally {
    abortSignal?.removeEventListener("abort", stop);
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
  let latestProgress:
    | Omit<UploadProgress, "uploadSpeed" | "timeRemaining">
    | undefined;
  let samples: { time: number; bytes: number }[] = [];
  // A part still in flight must not change the card after the upload ended
  let ended = false;

  // The speed is measured over the last seconds, not between two progress
  // events: the browser sends progress events in bursts, often several in the
  // same millisecond, and fills its network buffer at the start of each chunk.
  const updateStatus = () => {
    if (!latestProgress) return;
    const { progress, bytesUploaded, totalBytes } = latestProgress;
    const now = Date.now();

    samples = [
      ...samples.filter((s) => now - s.time <= UPLOAD_SPEED_WINDOW_MS),
      { time: now, bytes: bytesUploaded },
    ];
    const [oldest] = samples;
    const elapsed = oldest ? now - oldest.time : 0;
    const uploadSpeed =
      oldest && elapsed >= UPLOAD_SPEED_MIN_WINDOW_MS
        ? ((bytesUploaded - oldest.bytes) / elapsed) * 1000
        : 0;
    const timeRemaining =
      uploadSpeed > 0 ? (totalBytes - bytesUploaded) / uploadSpeed : 0;

    updateUpload((prev) => ({
      status: { ...prev.status, progress, uploadSpeed, timeRemaining },
    }));
  };

  const statusInterval = setInterval(updateStatus, UPLOAD_STATUS_INTERVAL_MS);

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
        if (ended) return;
        const isFirst = !latestProgress;
        latestProgress = progress;
        // Show at once the bytes that the server has when resuming
        if (isFirst) updateStatus();
      },
      onComplete: () => {
        ended = true;
        clearInterval(statusInterval);
        updateUpload((prev) => ({
          status: {
            ...prev.status,
            isUploading: false,
          },
        }));
      },
      onError: () => {
        ended = true;
        clearInterval(statusInterval);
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
