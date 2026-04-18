import type { DefaultEdgeOptions } from "@xyflow/react";

import { StreamInputNode, StreamInputNodeType } from "./StreamInputNode";
import {
  TranscodingOutputNode,
  TranscodingOutputNodeType,
} from "./TranscodingOutputNode";

export const nodeTypes = {
  [StreamInputNodeType]: StreamInputNode,
  [TranscodingOutputNodeType]: TranscodingOutputNode,
};

export const defaultEdgeOptions: DefaultEdgeOptions = {
  animated: true,
};

export const deleteKeyCodes = ["Backspace", "Delete"];
