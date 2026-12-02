import { useCallback, useEffect, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocalStorage, useMap } from "usehooks-ts";

import type { Upload } from "./upload-manager";
import { api } from "~/lib/api";
import { showError } from "~/lib/showError";
import { uploadFile } from "./upload";
import {
  clearUploadError,
  createNewUpload,
  createUploadUpdater,
  isUploadCancelled,
  isUploadRejected,
  markUploadForResume,
  uploadManagerContext,
} from "./upload-manager";

export default function UploadManagerProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const queryClient = useQueryClient();
  const [uploads, setUploads] = useLocalStorage<Upload[]>("uploads", []);
  const [abortControllers, abortControllersActions] = useMap<
    string,
    AbortController
  >(new Map());

  // Invalidate unpublished movies when uploads complete
  useEffect(() => {
    void queryClient.invalidateQueries({
      queryKey: api.movies.getMany.queryKey({ published: false }),
    });
    void queryClient.invalidateQueries({
      queryKey: api.movies.getDisplayableSections.queryKey(),
    });
  }, [uploads.length, queryClient]);

  // Mark all uploads as needing resume on mount
  useEffect(() => {
    if (uploads.length > 0) {
      setUploads((prev) =>
        prev.map((upload) => ({
          ...upload,
          needsResume: true,
        })),
      );
    }
    // Only run on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (abortControllers.size === 0) return;

    const askPageLeave = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };

    window.addEventListener("beforeunload", askPageLeave);
    return () => window.removeEventListener("beforeunload", askPageLeave);
  }, [abortControllers]);

  // Handle cross-tab synchronization: abort controllers when uploads are removed/cancelled
  useEffect(() => {
    uploads.forEach((upload) => {
      if (upload.status.cancelRequested) {
        abortControllers.get(upload.localId)?.abort();
        abortControllersActions.remove(upload.localId);
        setUploads((prev) => prev.filter((u) => u.localId !== upload.localId));
      }
    });
  }, [abortControllers, abortControllersActions, uploads, setUploads]);

  const startUpload = useCallback(
    async (file: File) => {
      const newUpload = createNewUpload(file);
      const abortController = new AbortController();

      // Add to uploads
      setUploads((prev) => [...prev, newUpload]);
      abortControllersActions.set(newUpload.localId, abortController);

      try {
        const uploadUpdater = createUploadUpdater(
          newUpload.localId,
          setUploads,
        );

        await uploadFile(
          file,
          uploadUpdater,
          undefined,
          abortController.signal,
        );

        // Remove upload after successful completion
        setUploads((prev) =>
          prev.filter((u) => u.localId !== newUpload.localId),
        );
        abortControllersActions.remove(newUpload.localId);
      } catch (error: unknown) {
        console.error("Upload error:", error);

        // Check if upload was cancelled
        if (isUploadCancelled(error, abortController.signal)) {
          // User cancelled, remove from list
          setUploads((prev) =>
            prev.filter((u) => u.localId !== newUpload.localId),
          );
        } else if (isUploadRejected(error)) {
          showError(error);
          setUploads((prev) =>
            prev.filter((u) => u.localId !== newUpload.localId),
          );
        } else {
          // Network or other error, mark for resume
          const errorMessage =
            error instanceof Error ? error.message : String(error);
          setUploads((prev) =>
            prev.map((u) =>
              u.localId === newUpload.localId
                ? markUploadForResume(u, errorMessage)
                : u,
            ),
          );
        }
        abortControllersActions.remove(newUpload.localId);
      }
    },
    [abortControllersActions, setUploads],
  );

  const resumeUpload = useCallback(
    async (upload: Upload, file: File) => {
      const abortController = new AbortController();

      // Clear error and mark as uploading
      setUploads((prev) =>
        prev.map((u) =>
          u.localId === upload.localId ? clearUploadError(u) : u,
        ),
      );

      // Store abort controller
      abortControllersActions.set(upload.localId, abortController);

      try {
        const uploadUpdater = createUploadUpdater(upload.localId, setUploads);

        await uploadFile(
          file,
          uploadUpdater,
          upload.id,
          abortController.signal,
        );

        // Remove upload after successful completion
        setUploads((prev) => prev.filter((u) => u.localId !== upload.localId));
        abortControllersActions.remove(upload.localId);
      } catch (error: unknown) {
        console.error("Resume upload error:", error);

        // Check if upload was cancelled
        if (isUploadCancelled(error, abortController.signal)) {
          // User cancelled, remove from list
          setUploads((prev) =>
            prev.filter((u) => u.localId !== upload.localId),
          );
        } else if (isUploadRejected(error)) {
          showError(error);
          setUploads((prev) =>
            prev.filter((u) => u.localId !== upload.localId),
          );
        } else {
          // Network or other error, mark for resume again
          const errorMessage =
            error instanceof Error ? error.message : String(error);
          setUploads((prev) =>
            prev.map((u) =>
              u.localId === upload.localId
                ? markUploadForResume(u, errorMessage)
                : u,
            ),
          );
        }
        abortControllersActions.remove(upload.localId);
      }
    },
    [abortControllersActions, setUploads],
  );

  const cancelUpload = useCallback(
    (id: string) => {
      abortControllers.get(id)?.abort();
      abortControllersActions.remove(id);
      setUploads((prev) => prev.filter((u) => u.localId !== id));
    },
    [abortControllers, abortControllersActions, setUploads],
  );

  const value = useMemo(
    () => ({
      uploads,
      startUpload,
      resumeUpload,
      cancelUpload,
    }),
    [uploads, startUpload, resumeUpload, cancelUpload],
  );

  return (
    <uploadManagerContext.Provider value={value}>
      {children}
    </uploadManagerContext.Provider>
  );
}
