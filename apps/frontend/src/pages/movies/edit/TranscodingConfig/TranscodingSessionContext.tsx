/* eslint-disable react-refresh/only-export-components */
import type { z } from "zod/v4";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import i18next from "i18next";

import type { transcodingSchema } from "@app/common/schemas/transcodings";

import { api } from "~/lib/api";
import { attemptErrorTranslation } from "~/lib/attemptErrorTranslation";
import { useSet } from "~/lib/hooks/useSet";

export type TranscodingProgress = z.infer<
  typeof transcodingSchema.api.getProgress.output
>[string];

export interface TranscodingSession {
  movieId: string;
  frozen: boolean;
  triggeredIds: ReadonlySet<string>;
  isReady: (output: { id: string; ready: boolean }) => boolean;
  progressById: Record<string, TranscodingProgress | undefined>;
  onPerform: (transcodingId: string) => void;
  onPerformMany: (transcodingIds: string[]) => void;
  onCancel: (transcodingId: string) => void;
  onJobEnded: (transcodingId: string) => void;
  onSettingsChanged: (transcodingId: string) => void;
  queueSave: (save: () => Promise<unknown>) => void;
}

const TranscodingSessionCtx = createContext<TranscodingSession | null>(null);

export function TranscodingSessionProvider({
  movieId,
  children,
}: {
  movieId: string;
  children: React.ReactNode;
}) {
  const queryClient = useQueryClient();
  const { mutateAsync: performTranscodings } = useMutation(
    api.transcoding.perform.mutationOptions(movieId)(),
  );
  const { mutate: cancelTranscodings } = useMutation(
    api.transcoding.cancel.mutationOptions(movieId)(),
  );

  const [triggeredIds, triggeredActions] = useSet<string>();
  // The ready flag of an output, when this page knows a newer value than the
  // one that the editor loaded
  const [readyById, setReadyById] = useState<Record<string, boolean>>({});
  const setReady = useCallback((id: string, ready: boolean) => {
    setReadyById((prev) => ({ ...prev, [id]: ready }));
  }, []);
  // Jobs that the server accepted from this page
  const [acceptedIds, acceptedActions] = useSet<string>();

  const frozen =
    useQuery(api.transcoding.getFrozen.queryOptions(movieId)).data?.frozen ??
    false;

  const progressQuery = useQuery({
    ...api.transcoding.getProgress.queryOptions(movieId),
    // Jobs run on the server, so poll even when this page started none.
    refetchInterval: (query) =>
      triggeredIds.size > 0 ||
      Object.values(query.state.data ?? {}).some((p) => !p.error)
        ? 500
        : 5000,
  });
  const progressQueryData = progressQuery.data;
  // The server reports progress only for an output that is not ready: its
  // job waits, runs or failed, also when another page started it
  const isReady = useCallback(
    (output: { id: string; ready: boolean }) =>
      !progressQueryData?.[output.id] && (readyById[output.id] ?? output.ready),
    [readyById, progressQueryData],
  );
  // Jobs that the server refused to start, shown as failed on their node
  const [refusedById, setRefusedById] = useState<
    Record<string, TranscodingProgress>
  >({});
  const progressById = useMemo(
    () => ({ ...refusedById, ...progressQueryData }),
    [refusedById, progressQueryData],
  );

  // A refused change can mean that the movie was frozen in the meantime
  const refetchFrozen = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: api.transcoding.getFrozen.queryKey(movieId),
    });
  }, [queryClient, movieId]);

  // The worker reads the saved list. Saves run one after another, and a
  // start waits for the saves sent before it, so the worker finds the job.
  const savesRef = useRef<Promise<unknown>>(Promise.resolve());
  const queueSave = useCallback(
    (save: () => Promise<unknown>) => {
      savesRef.current = savesRef.current.then(save).catch(refetchFrozen);
    },
    [refetchFrozen],
  );

  // Starts that the server has not answered yet. During a start the server
  // removes the previous job of the output, and its progress goes away.
  const pendingStartsRef = useRef(new Set<string>());

  const onPerformMany = useCallback(
    (transcodingIds: string[]) => {
      if (transcodingIds.length === 0) return;
      for (const id of transcodingIds) {
        pendingStartsRef.current.add(id);
        triggeredActions.add(id);
        acceptedActions.remove(id);
      }
      setRefusedById((prev) =>
        Object.fromEntries(
          Object.entries(prev).filter(([id]) => !transcodingIds.includes(id)),
        ),
      );
      void savesRef.current
        .then(() => performTranscodings(transcodingIds))
        .then(
          () => {
            for (const id of transcodingIds) {
              acceptedActions.add(id);
              // The server cleared the ready flag before it queued the job
              setReady(id, false);
            }
          },
          (error: unknown) => {
            const refused: TranscodingProgress = {
              percent: 0,
              updatedAt: new Date().toISOString(),
              error: attemptErrorTranslation(
                i18next.t,
                error instanceof Error ? error : String(error),
              ),
            };
            for (const id of transcodingIds) triggeredActions.remove(id);
            setRefusedById((prev) => ({
              ...prev,
              ...Object.fromEntries(transcodingIds.map((id) => [id, refused])),
            }));
            refetchFrozen();
            // The server starts the outputs one by one and clears the ready
            // flag before it queues the job. A refused start can have cleared
            // some flags.
            void queryClient
              .fetchQuery(api.transcoding.get.queryOptions(movieId))
              .then((saved) => {
                for (const t of saved) {
                  if (transcodingIds.includes(t.id)) setReady(t.id, t.ready);
                }
              });
          },
        )
        .finally(() => {
          for (const id of transcodingIds) pendingStartsRef.current.delete(id);
        });
    },
    [
      performTranscodings,
      triggeredActions,
      acceptedActions,
      setReady,
      refetchFrozen,
      queryClient,
      movieId,
    ],
  );

  const onPerform = useCallback(
    (transcodingId: string) => onPerformMany([transcodingId]),
    [onPerformMany],
  );

  const onCancel = useCallback(
    (transcodingId: string) => {
      cancelTranscodings([transcodingId]);
      triggeredActions.remove(transcodingId);
    },
    [cancelTranscodings, triggeredActions],
  );

  // The server removes the progress on success and on cancel, and the error
  // of a failed job when a save or a delete removes the job.
  // Only the ready flag tells them apart. A start from another page cleared
  // the flag that this page holds.
  const onJobEnded = useCallback(
    (transcodingId: string) => {
      if (pendingStartsRef.current.has(transcodingId)) return;
      setReady(transcodingId, false);
      void queryClient
        .fetchQuery(api.transcoding.get.queryOptions(movieId))
        .then((transcodings) => {
          triggeredActions.remove(transcodingId);
          setReady(
            transcodingId,
            transcodings.some((t) => t.id === transcodingId && t.ready),
          );
        });
    },
    [queryClient, movieId, triggeredActions, setReady],
  );

  // The server makes an output not ready when a save changes its settings
  const onSettingsChanged = useCallback(
    (transcodingId: string) => setReady(transcodingId, false),
    [setReady],
  );

  // A short job can end before the first progress request. Its progress then
  // never appears, and only the ready flag shows the end. The server clears
  // the ready flag before it accepts a job, so a ready job has ended.
  const silentIds = [...acceptedIds]
    .filter((id) => triggeredIds.has(id) && !progressById[id])
    .join(",");
  const removeTriggered = triggeredActions.remove;
  const removeAccepted = acceptedActions.remove;
  useEffect(() => {
    if (!silentIds) return;

    const timer = setInterval(() => {
      void queryClient
        .fetchQuery({
          ...api.transcoding.get.queryOptions(movieId),
          staleTime: 0,
        })
        .then((transcodings) => {
          for (const id of silentIds.split(",")) {
            if (transcodings.some((t) => t.id === id && t.ready)) {
              setReady(id, true);
              removeTriggered(id);
              removeAccepted(id);
            }
          }
        });
    }, 1000);

    return () => clearInterval(timer);
  }, [
    silentIds,
    queryClient,
    movieId,
    setReady,
    removeTriggered,
    removeAccepted,
  ]);

  const value = useMemo<TranscodingSession>(
    () => ({
      movieId,
      frozen,
      triggeredIds,
      isReady,
      progressById,
      onPerform,
      onPerformMany,
      onCancel,
      onJobEnded,
      onSettingsChanged,
      queueSave,
    }),
    [
      movieId,
      frozen,
      triggeredIds,
      isReady,
      progressById,
      onPerform,
      onPerformMany,
      onCancel,
      onJobEnded,
      onSettingsChanged,
      queueSave,
    ],
  );

  return (
    <TranscodingSessionCtx.Provider value={value}>
      {children}
    </TranscodingSessionCtx.Provider>
  );
}

export function useTranscodingSession() {
  const ctx = useContext(TranscodingSessionCtx);
  if (!ctx) throw new Error("TranscodingSessionProvider is missing");
  return ctx;
}
