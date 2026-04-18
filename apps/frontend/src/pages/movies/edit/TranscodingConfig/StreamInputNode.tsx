import type z from "zod";
import { Typography } from "@mui/material";
import { Handle, Position } from "@xyflow/react";
import { useTranslation } from "react-i18next";

import type { uploadSchema } from "@app/common/schemas/upload";
import type { Node, NodeProps } from "@xyflow/react";

import type { DetailRow } from "./DetailRows";
import { DetailRows } from "./DetailRows";
import { mediaTypeMeta } from "./mediaTypeMeta";
import { HANDLE_STYLE, NodeCard } from "./NodeCard";

type StreamSchema = z.infer<typeof uploadSchema.object>["streams"][number];
type Tr = ReturnType<typeof useTranslation>["t"];

export const StreamInputNodeType = "StreamInputNode";
export type StreamInputNodeType = `${typeof StreamInputNodeType}`;
export type StreamInputNode = Node<StreamSchema, StreamInputNodeType>;

export function StreamInputNode({ data }: NodeProps<StreamInputNode>) {
  const { t } = useTranslation();
  const meta = mediaTypeMeta[data.type];
  const { Icon } = meta;

  return (
    <NodeCard
      side="input"
      meta={meta}
      header={
        <>
          <Icon fontSize="small" />
          <Typography variant="caption" sx={{ fontWeight: 600 }}>
            {t(meta.labelKey)} · #{data.index}
          </Typography>
        </>
      }
    >
      <Typography variant="body2" noWrap title={data.name}>
        {data.name || t("page.movies.edit.transcoding.node.unnamed")}
      </Typography>
      <DetailRows rows={streamRows(data, t)} />

      <Handle
        type="source"
        position={Position.Right}
        style={{ ...HANDLE_STYLE, background: meta.color }}
      />
    </NodeCard>
  );
}

function streamRows(data: StreamSchema, t: Tr): DetailRow[] {
  const rows: DetailRow[] = [
    [t("page.movies.edit.transcoding.fields.codec"), data.codec],
  ];

  if (data.language)
    rows.push([
      t("page.movies.edit.transcoding.fields.language"),
      data.language,
    ]);
  if (data.bitrate != null)
    rows.push([
      t("page.movies.edit.transcoding.fields.bitrate"),
      `${Math.round(data.bitrate / 1000)} kbps`,
    ]);

  if (data.type === "VIDEO") {
    if (data.width != null && data.height != null)
      rows.push([
        t("page.movies.edit.transcoding.fields.resolution"),
        `${data.width}×${data.height}`,
      ]);
    if (data.isHdr)
      rows.push([
        t("page.movies.edit.transcoding.fields.hdr"),
        t("page.movies.edit.transcoding.fields.yes"),
      ]);
  }

  if (data.type === "AUDIO" && data.channels != null)
    rows.push([
      t("page.movies.edit.transcoding.fields.channels"),
      String(data.channels),
    ]);

  return rows;
}
