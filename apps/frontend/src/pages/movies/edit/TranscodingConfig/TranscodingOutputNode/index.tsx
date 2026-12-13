import type z from "zod";
import { useEffect, useRef, useState } from "react";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditIcon from "@mui/icons-material/Edit";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import ReplayIcon from "@mui/icons-material/Replay";
import StopIcon from "@mui/icons-material/Stop";
import { IconButton, Typography } from "@mui/material";
import { Handle, Position, useReactFlow } from "@xyflow/react";
import { useTranslation } from "react-i18next";

import type { transcodingSchema } from "@app/common/schemas/transcodings";
import type { Node, NodeProps } from "@xyflow/react";

import type { TranscodingProgress } from "../TranscodingSessionContext";
import type { AppNodeType } from "../types";
import { mediaTypeMeta } from "../mediaTypeMeta";
import { HANDLE_STYLE, NodeCard } from "../NodeCard";
import { StreamInputNodeType } from "../StreamInputNode";
import { useTranscodingSession } from "../TranscodingSessionContext";
import { Details } from "./Details";
import { EditDialog } from "./EditDialog";
import { StatusIndicator } from "./StatusIndicator";

type TranscodingSchema = z.infer<typeof transcodingSchema.object>;
type Settings = TranscodingSchema["settings"];

// Compared as the server compares them, with a missing value as null
function sameSettings(a: Settings, b: Settings) {
  const keys: (keyof Settings)[] = [
    "bitrate",
    "width",
    "height",
    "codec",
    "hdrToSdr",
    "audioChannels",
    "audioNormalize",
  ];
  return keys.every((key) => (a[key] ?? null) === (b[key] ?? null));
}

export const TranscodingOutputNodeType = "TranscodingOutputNode";
export type TranscodingOutputNodeType = `${typeof TranscodingOutputNodeType}`;
export type TranscodingOutputNode = Node<
  TranscodingSchema,
  TranscodingOutputNodeType
>;

export function TranscodingOutputNode({
  id,
  data,
}: NodeProps<TranscodingOutputNode>) {
  const { t } = useTranslation();
  const meta = mediaTypeMeta[data.type];
  const { Icon } = meta;
  const { deleteElements, updateNodeData, getEdges, getNode } =
    useReactFlow<AppNodeType>();

  const {
    frozen,
    triggeredIds,
    isReady,
    progressById,
    onPerform,
    onCancel,
    onJobEnded,
    onSettingsChanged,
  } = useTranscodingSession();
  const progress = progressById[data.id];
  const failureMessage = progress?.error ?? null;
  // A job started from another page or before a reload has progress only.
  const isActive =
    triggeredIds.has(data.id) || (progress !== undefined && !progress.error);

  const isCompleted = !isActive && isReady(data);
  const hasFailed = !isCompleted && failureMessage !== null;
  const isTranscoding = isActive && !isCompleted && !hasFailed;

  // The progress goes away when the job ends, a moment before this page
  // knows how it ended. The ring keeps its last value until then.
  const [lastPercent, setLastPercent] = useState(0);
  const percent = progress?.percent ?? (isTranscoding ? lastPercent : 0);
  if (percent !== lastPercent) setLastPercent(percent);

  const lastProgressRef = useRef<TranscodingProgress | null>(null);

  useEffect(() => {
    const prev = lastProgressRef.current;
    lastProgressRef.current = progress ?? null;
    if (!progress && prev) onJobEnded(data.id);
  }, [progress, data.id, onJobEnded]);

  const [editOpen, setEditOpen] = useState(false);
  // The edge tells which stream feeds the output. data.inputIndex is only
  // set when the outputs are saved.
  const sourceSize = () => {
    const source = getNode(
      getEdges().find((e) => e.target === id)?.source ?? "",
    );
    if (source?.type !== StreamInputNodeType) return null;
    const { width, height } = source.data;
    return width && height ? { width, height } : null;
  };

  return (
    <NodeCard
      side="output"
      meta={meta}
      header={
        <>
          <Icon fontSize="small" />
          <Typography variant="caption" sx={{ fontWeight: 600, flexGrow: 1 }}>
            {t(meta.labelKey)}
          </Typography>
          <StatusIndicator
            isCompleted={isCompleted}
            isTranscoding={isTranscoding}
            isWaiting={progress?.waiting ?? false}
            hasFailed={hasFailed}
            failureMessage={failureMessage}
            percent={percent}
          />
          <IconButton
            size="small"
            aria-label={
              hasFailed
                ? t("page.movies.edit.transcoding.node.actions.retry")
                : isTranscoding
                  ? t("page.movies.edit.transcoding.node.actions.cancel")
                  : t("page.movies.edit.transcoding.node.actions.start")
            }
            onClick={() =>
              isTranscoding ? onCancel(data.id) : onPerform(data.id)
            }
            disabled={frozen}
            sx={{ p: 0.25, color: "inherit" }}
          >
            {hasFailed ? (
              <ReplayIcon fontSize="small" />
            ) : isTranscoding ? (
              <StopIcon fontSize="small" />
            ) : (
              <PlayArrowIcon fontSize="small" />
            )}
          </IconButton>
          <IconButton
            size="small"
            aria-label={t("page.movies.edit.transcoding.node.actions.edit")}
            onClick={() => setEditOpen(true)}
            disabled={frozen}
            sx={{ p: 0.25, color: "inherit" }}
          >
            <EditIcon fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            aria-label={t("page.movies.edit.transcoding.node.actions.delete")}
            onClick={() => void deleteElements({ nodes: [{ id }] })}
            disabled={frozen}
            sx={{ p: 0.25, color: "inherit" }}
          >
            <DeleteOutlineIcon fontSize="small" />
          </IconButton>
        </>
      }
    >
      <Handle
        type="target"
        position={Position.Left}
        style={{ ...HANDLE_STYLE, background: meta.color }}
      />
      <Typography variant="body2" noWrap title={data.name}>
        {data.name || t("page.movies.edit.transcoding.node.unnamed")}
      </Typography>
      <Details data={data} />

      {/* Mounted only while open: Cancel drops the edits, and each opening
          starts from the node settings */}
      {editOpen && !frozen && (
        <EditDialog
          open
          data={data}
          sourceSize={sourceSize()}
          onClose={() => setEditOpen(false)}
          onSave={(patch) => {
            updateNodeData(id, patch);
            if (!sameSettings(patch.settings, data.settings)) {
              onSettingsChanged(data.id);
            }
          }}
        />
      )}
    </NodeCard>
  );
}
