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
import { mediaTypeMeta } from "../mediaTypeMeta";
import { HANDLE_STYLE, NodeCard } from "../NodeCard";
import { useTranscodingSession } from "../TranscodingSessionContext";
import { Details } from "./Details";
import { EditDialog } from "./EditDialog";
import { StatusIndicator } from "./StatusIndicator";

type TranscodingSchema = z.infer<typeof transcodingSchema.object>;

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
  const { deleteElements, updateNodeData } = useReactFlow();

  const {
    triggeredIds,
    completedIds,
    progressById,
    onPerform,
    onCancel,
    onComplete,
  } = useTranscodingSession();
  const triggered = triggeredIds.has(data.id);
  const progress = progressById[data.id];
  const percent = progress?.percent ?? 0;
  const failureMessage = progress?.error ?? null;

  const isCompleted = completedIds.has(data.id) || data.ready;
  const hasFailed = triggered && !isCompleted && failureMessage !== null;
  const isTranscoding = triggered && !isCompleted && !hasFailed;

  const lastProgressRef = useRef<TranscodingProgress | null>(null);

  useEffect(() => {
    if (!triggered) {
      lastProgressRef.current = null;
      return;
    }
    const prev = lastProgressRef.current;
    if (progress) {
      lastProgressRef.current = progress;
      if (!progress.error && progress.percent >= 100) onComplete(data.id);
      return;
    }
    if (prev && !prev.error) {
      lastProgressRef.current = null;
      onComplete(data.id);
    } else if (prev?.error) {
      lastProgressRef.current = null;
    }
  }, [triggered, progress, data.id, onComplete]);

  const [editOpen, setEditOpen] = useState(false);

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
            sx={{ p: 0.25, color: "inherit" }}
          >
            <EditIcon fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            aria-label={t("page.movies.edit.transcoding.node.actions.delete")}
            onClick={() => void deleteElements({ nodes: [{ id }] })}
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

      <EditDialog
        open={editOpen}
        data={data}
        onClose={() => setEditOpen(false)}
        onSave={(patch) => updateNodeData(id, patch)}
      />
    </NodeCard>
  );
}
