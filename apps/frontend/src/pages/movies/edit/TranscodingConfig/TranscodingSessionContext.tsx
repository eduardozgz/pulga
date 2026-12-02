/* eslint-disable react-refresh/only-export-components */
import type { z } from "zod/v4";
import { createContext, useCallback, useContext, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { transcodingSchema } from "@app/common/schemas/transcodings";

import { api } from "~/lib/api";
import { useSet } from "~/lib/hooks/useSet";

export type TranscodingProgress = z.infer<
  typeof transcodingSchema.api.getProgress.output
>[string];

export interface TranscodingSession {
  movieId: string;
  triggeredIds: ReadonlySet<string>;
  completedIds: ReadonlySet<string>;
  progressById: Record<string, TranscodingProgress | undefined>;
  onPerform: (transcodingId: string) => void;
  onPerformMany: (transcodingIds: string[]) => void;
  onCancel: (transcodingId: string) => void;
  onJobEnded: (transcodingId: string) => void;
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
  const { mutate: performTranscodings } = useMutation(
    api.transcoding.perform.mutationOptions(movieId)(),
  );
  const { mutate: cancelTranscodings } = useMutation(
    api.transcoding.cancel.mutationOptions(movieId)(),
  );

  const [triggeredIds, triggeredActions] = useSet<string>();
  const [completedIds, completedActions] = useSet<string>();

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
  const progressById = useMemo(
    () => progressQueryData ?? {},
    [progressQueryData],
  );

  const onPerformMany = useCallback(
    (transcodingIds: string[]) => {
      if (transcodingIds.length === 0) return;
      for (const id of transcodingIds) {
        triggeredActions.add(id);
        completedActions.remove(id);
      }
      performTranscodings(transcodingIds);
    },
    [performTranscodings, triggeredActions, completedActions],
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

  // The server removes the progress on success and on cancel.
  // Only the ready flag tells them apart.
  const onJobEnded = useCallback(
    (transcodingId: string) => {
      void queryClient
        .fetchQuery(api.transcoding.get.queryOptions(movieId))
        .then((transcodings) => {
          triggeredActions.remove(transcodingId);
          if (transcodings.some((t) => t.id === transcodingId && t.ready)) {
            completedActions.add(transcodingId);
          }
        });
    },
    [queryClient, movieId, triggeredActions, completedActions],
  );

  const value = useMemo<TranscodingSession>(
    () => ({
      movieId,
      triggeredIds,
      completedIds,
      progressById,
      onPerform,
      onPerformMany,
      onCancel,
      onJobEnded,
    }),
    [
      movieId,
      triggeredIds,
      completedIds,
      progressById,
      onPerform,
      onPerformMany,
      onCancel,
      onJobEnded,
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
