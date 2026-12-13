import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import type { StreamInputNode } from "./StreamInputNode";
import type { TranscodingOutputNode } from "./TranscodingOutputNode";
import type { AppEdgeType, AppNodeType } from "./types";
import { api } from "~/lib/api";
import { streamNodeId, transcodingNodeId } from "./graph/ids";
import { mediaTypeMeta } from "./mediaTypeMeta";
import { EMPTY_SETTINGS } from "./presets/helpers";
import { StreamInputNodeType } from "./StreamInputNode";
import { TranscodingOutputNodeType } from "./TranscodingOutputNode";
import { useTranscodingSession } from "./TranscodingSessionContext";

type UploadData = Awaited<ReturnType<typeof api.uploads.get.queryFn>>;
type TranscodingData = Awaited<ReturnType<typeof api.transcoding.get.queryFn>>;
type Stream = UploadData["streams"][number];
type Transcoding = TranscodingData[number];

const COLUMN_GAP = 480;
const ROW_GAP = 200;
const GROUP_GAP = 80;

export function useFetchTranscodingConfig({
  uploadId,
  movieId,
}: {
  uploadId: string;
  movieId: string;
}) {
  const queryClient = useQueryClient();
  const { frozen } = useTranscodingSession();
  const [nodes, setNodes] = useState<AppNodeType[]>([]);
  const [edges, setEdges] = useState<AppEdgeType[]>([]);
  const [streams, setStreams] = useState<Stream[]>([]);
  const [fileBitrate, setFileBitrate] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void Promise.all([
      queryClient.ensureQueryData(api.uploads.get.queryOptions(uploadId)),
      // Saves do not update the cached list, so read the saved outputs. A
      // freeze reads them again, without the changes the server refused.
      queryClient.fetchQuery(api.transcoding.get.queryOptions(movieId)),
    ]).then(([upload, transcodings]) => {
      if (cancelled) return;

      const { nodes, edges } = layoutGraph(upload.streams, transcodings);
      setStreams(upload.streams);
      setFileBitrate(upload.bitrate);
      setNodes(nodes);
      setEdges(edges);
      setReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [queryClient, uploadId, movieId, frozen]);

  return { nodes, setNodes, edges, setEdges, streams, fileBitrate, ready };
}

function makeTranscodingEdge(
  streamIndex: number,
  transcodingId: string,
  type: Transcoding["type"],
): AppEdgeType {
  return {
    id: `${streamNodeId(streamIndex)}->${transcodingNodeId(transcodingId)}`,
    source: streamNodeId(streamIndex),
    target: transcodingNodeId(transcodingId),
    style: {
      stroke: mediaTypeMeta[type].color,
      strokeWidth: 2,
      opacity: 0.6,
    },
  };
}

export function layoutGraph(
  streams: Stream[],
  transcodings: Transcoding[],
): { nodes: AppNodeType[]; edges: AppEdgeType[] } {
  const streamNodes: StreamInputNode[] = [];
  const transcodingNodes: TranscodingOutputNode[] = [];
  const edges: AppEdgeType[] = [];

  let yCursor = 0;

  for (const stream of streams) {
    const outputs = transcodings.filter((t) => t.inputIndex === stream.index);
    const rowCount = Math.max(outputs.length, 1);

    streamNodes.push({
      id: streamNodeId(stream.index),
      type: StreamInputNodeType,
      position: {
        x: 0,
        y: yCursor + ((rowCount - 1) * ROW_GAP) / 2,
      },
      data: stream,
      deletable: false,
    });

    outputs.forEach((transcoding, i) => {
      transcodingNodes.push({
        id: transcodingNodeId(transcoding.id),
        type: TranscodingOutputNodeType,
        position: { x: COLUMN_GAP, y: yCursor + i * ROW_GAP },
        data: transcoding,
      });
      edges.push(
        makeTranscodingEdge(stream.index, transcoding.id, stream.type),
      );
    });

    yCursor += rowCount * ROW_GAP + GROUP_GAP;
  }

  return {
    nodes: [...streamNodes, ...transcodingNodes],
    edges,
  };
}

export function createTranscodingNodeFromStream(
  stream: Stream,
  position: { x: number; y: number },
): { node: TranscodingOutputNode; edge: AppEdgeType } {
  const id = crypto.randomUUID();
  const transcoding: Transcoding = {
    id,
    name: `New ${stream.type.toLowerCase()} transcoding`,
    inputIndex: stream.index,
    type: stream.type,
    language: stream.language,
    settings: {
      ...EMPTY_SETTINGS,
      codec: defaultCodec(stream.type),
    },
    ready: false,
    readyAt: null,
  };

  return {
    node: {
      id: transcodingNodeId(id),
      type: TranscodingOutputNodeType,
      position,
      data: transcoding,
    },
    edge: makeTranscodingEdge(stream.index, id, stream.type),
  };
}

function defaultCodec(type: Transcoding["type"]): string {
  switch (type) {
    case "VIDEO":
      return "h264";
    case "AUDIO":
      return "aac";
    case "SUBTITLES":
      return "webvtt";
  }
}
