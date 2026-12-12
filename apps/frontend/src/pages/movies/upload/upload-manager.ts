import { createContext, useContext } from "react";
import { v4 as uuidv4 } from "uuid";

import { isKnownError } from "~/lib/isKnownError";

export interface UploadStatus {
  cancelRequested: boolean;
  isUploading: boolean;
  progress: number;
  uploadSpeed: number;
  timeRemaining: number;
}

export interface UploadManagerContext {
  uploads: Upload[];
  startUpload: (file: File) => Promise<void>;
  resumeUpload: (upload: Upload, file: File) => Promise<void>;
  cancelUpload: (id: string) => void;
}

export interface Upload {
  id: string;
  localId: string;
  filename: string;
  status: UploadStatus;
  needsResume: boolean;
  error?: string;
}

export const uploadManagerContext = createContext<UploadManagerContext>({
  uploads: [],
  startUpload: () => Promise.resolve(),
  resumeUpload: () => Promise.resolve(),
  cancelUpload: () => void 0,
});

export const useUploadManager = () => {
  return useContext(uploadManagerContext);
};

// Helper functions for upload management

export const createInitialStatus = (): UploadStatus => ({
  cancelRequested: false,
  isUploading: true,
  progress: 0,
  uploadSpeed: 0,
  timeRemaining: 0,
});

export const createNewUpload = (file: File): Upload => ({
  localId: uuidv4(),
  filename: file.name,
  id: "",
  needsResume: false,
  status: createInitialStatus(),
});

export const isUploadCancelled = (
  error: unknown,
  abortSignal: AbortSignal,
): boolean => {
  const errorMessage = error instanceof Error ? error.message : String(error);
  return errorMessage === "Upload cancelled" || abortSignal.aborted;
};

// The server removes an upload that is not a valid media file, so it cannot
// be resumed.
export const isUploadRejected = (error: unknown): boolean =>
  isKnownError(error, "INVALID_MEDIA_FILE") ||
  isKnownError(error, "UNSUPPORTED_DOLBY_VISION");

export const markUploadForResume = (upload: Upload, error: string): Upload => ({
  ...upload,
  error,
  needsResume: true,
  status: { ...upload.status, isUploading: false },
});

export const clearUploadError = (upload: Upload): Upload => ({
  ...upload,
  error: undefined,
  needsResume: false,
  status: { ...upload.status, isUploading: true },
});

export const createUploadUpdater = (
  uploadId: string,
  setUploads: React.Dispatch<React.SetStateAction<Upload[]>>,
) => {
  return (update: Partial<Upload> | ((prev: Upload) => Partial<Upload>)) => {
    setUploads((prev) => {
      const upload = prev.find((u) => u.localId === uploadId);
      if (!upload) return prev;

      const partialUpdate =
        typeof update === "function" ? update(upload) : update;

      return prev.map((u) =>
        u.localId === uploadId
          ? { ...u, ...partialUpdate, needsResume: false }
          : u,
      );
    });
  };
};
