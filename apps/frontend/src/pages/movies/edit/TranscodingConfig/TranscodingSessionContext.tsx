/* eslint-disable react-refresh/only-export-components */
import type { z } from "zod/v4";
import { createContext, useCallback, useContext, useMemo } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";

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
  onComplete: (transcodingId: string) => void;
}

const TranscodingSessionCtx = createContext<TranscodingSession | null>(null);

export function TranscodingSessionProvider({
  movieId,
  children,
}: {
  movieId: string;
  children: React.ReactNode;
}) {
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
    refetchInterval: 500,
    enabled: triggeredIds.size > 0,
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

  const onComplete = useCallback(
    (transcodingId: string) => completedActions.add(transcodingId),
    [completedActions],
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
      onComplete,
    }),
    [
      movieId,
      triggeredIds,
      completedIds,
      progressById,
      onPerform,
      onPerformMany,
      onCancel,
      onComplete,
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
