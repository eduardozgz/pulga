import type { Edge } from "@xyflow/react";

import type { StreamInputNode } from "./StreamInputNode";
import type { TranscodingOutputNode } from "./TranscodingOutputNode";

export type AppNodeType = StreamInputNode | TranscodingOutputNode;
export type AppEdgeType = Edge;
