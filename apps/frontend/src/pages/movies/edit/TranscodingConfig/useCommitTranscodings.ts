import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";

import type { TranscodingUpdate } from "@app/common/schemas/transcodings";

import type { AppEdgeType, AppNodeType } from "./types";
import { api } from "~/lib/api";
import { streamIndexFromNodeId } from "./graph/ids";
import { TranscodingOutputNodeType } from "./TranscodingOutputNode";
import { useTranscodingSession } from "./TranscodingSessionContext";

export function deriveTranscodingUpdates(
  nodes: AppNodeType[],
  edges: AppEdgeType[],
): TranscodingUpdate[] {
  const updates: TranscodingUpdate[] = [];

  for (const node of nodes) {
    if (node.type !== TranscodingOutputNodeType) continue;

    const incoming = edges.find((e) => e.target === node.id);
    const inputIndex = streamIndexFromNodeId(incoming?.source);
    if (inputIndex === null) continue;

    const { id, name, type, language, settings } = node.data;
    updates.push({ id, name, inputIndex, type, language, settings });
  }

  return updates;
}

// JSON.stringify with sorted keys — stable regardless of property order
function stableStringify(value: unknown): string {
  return JSON.stringify(value, (_key, val: unknown) => {
    if (val === null || typeof val !== "object" || Array.isArray(val)) {
      return val;
    }
    const sorted: Record<string, unknown> = {};
    for (const k of Object.keys(val as Record<string, unknown>).sort()) {
      sorted[k] = (val as Record<string, unknown>)[k];
    }
    return sorted;
  });
}

export function useCommitTranscodings({
  movieId,
  ready,
  nodes,
  edges,
}: {
  movieId: string;
  ready: boolean;
  nodes: AppNodeType[];
  edges: AppEdgeType[];
}) {
  // Counter that increments on every successful save; SaveIndicator just
  // watches for changes, it doesn't need the real timestamp.
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const { queueSave, frozen } = useTranscodingSession();
  const { mutateAsync, isPending } = useMutation(
    api.transcoding.update.mutationOptions(movieId)({
      invalidate: false,
      onSuccess: () => setSavedAt((prev) => (prev ?? 0) + 1),
    }),
  );

  const derived = useMemo(
    () => deriveTranscodingUpdates(nodes, edges),
    [nodes, edges],
  );

  const lastSentRef = useRef<string | null>(null);

  useEffect(() => {
    if (!ready || frozen) return;
    const serialized = stableStringify(derived);

    if (lastSentRef.current === null) {
      // First render after load — this is the server state, don't re-send it.
      lastSentRef.current = serialized;
      return;
    }

    if (lastSentRef.current === serialized) return;

    lastSentRef.current = serialized;
    queueSave(() => mutateAsync(derived));
  }, [ready, frozen, derived, mutateAsync, queueSave]);

  return { isSaving: isPending, savedAt };
}
