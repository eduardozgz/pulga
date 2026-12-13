import { useCallback, useRef, useState } from "react";
import AcUnitIcon from "@mui/icons-material/AcUnit";
import CameraRollIcon from "@mui/icons-material/CameraRoll";
import DeleteSweepIcon from "@mui/icons-material/DeleteSweep";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import {
  Alert,
  Button,
  Card,
  Chip,
  Divider,
  Stack,
  Typography,
} from "@mui/material";
import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  Background,
  BackgroundVariant,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from "@xyflow/react";
import { useTranslation } from "react-i18next";

import type {
  IsValidConnection,
  OnConnect,
  OnConnectEnd,
  OnEdgesChange,
  OnNodesChange,
} from "@xyflow/react";
import { getUnsupportedReason } from "@app/common/unsupportedStream";

import type { Preset } from "./presets";
import type { StreamInputNode } from "./StreamInputNode";
import type { AppEdgeType, AppNodeType } from "./types";
import LoadingScreen from "~/components/LoadingScreen";
import { cn } from "~/lib/cn";
import { useIsFullscreen } from "~/lib/hooks/useIsFullscreen";
import { defaultEdgeOptions, deleteKeyCodes, nodeTypes } from "./flowConfig";
import { FlowControls } from "./FlowControls";
import { FreezeButton } from "./FreezeButton";
import { streamIndexFromNodeId } from "./graph/ids";
import { PortalContainerProvider } from "./PortalContainerContext";
import { PresetsMenu } from "./PresetsMenu";
import { SaveIndicator } from "./SaveIndicator";
import { StreamInputNodeType } from "./StreamInputNode";
import { TranscodingOutputNodeType } from "./TranscodingOutputNode";
import {
  TranscodingSessionProvider,
  useTranscodingSession,
} from "./TranscodingSessionContext";
import {
  deriveTranscodingUpdates,
  useCommitTranscodings,
} from "./useCommitTranscodings";
import {
  createTranscodingNodeFromStream,
  layoutGraph,
  useFetchTranscodingConfig,
} from "./useFetchTranscodingConfig";

export function TranscodingConfig(props: {
  movieId: string;
  uploadId: string;
  className?: string;
}) {
  return (
    <ReactFlowProvider>
      <TranscodingSessionProvider movieId={props.movieId}>
        <TranscodingConfigInner {...props} />
      </TranscodingSessionProvider>
    </ReactFlowProvider>
  );
}

function TranscodingConfigInner({
  movieId,
  uploadId,
  className,
}: {
  movieId: string;
  uploadId: string;
  className?: string;
}) {
  const { t } = useTranslation();
  const { nodes, setNodes, edges, setEdges, streams, fileBitrate, ready } =
    useFetchTranscodingConfig({ uploadId, movieId });

  const { isSaving, savedAt } = useCommitTranscodings({
    movieId,
    ready,
    nodes,
    edges,
  });
  const { screenToFlowPosition, getNodes, getEdges, fitView } = useReactFlow<
    AppNodeType,
    AppEdgeType
  >();
  const { onPerformMany, frozen, triggeredIds, isReady, progressById } =
    useTranscodingSession();
  const readyCount = nodes.filter(
    (n) => n.type === TranscodingOutputNodeType && isReady(n.data),
  ).length;
  const busy =
    isSaving ||
    triggeredIds.size > 0 ||
    Object.values(progressById).some((p) => p && !p.error);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerEl, setContainerEl] = useState<HTMLDivElement | null>(null);
  const setContainerRef = useCallback((el: HTMLDivElement | null) => {
    containerRef.current = el;
    setContainerEl(el);
  }, []);
  const isFullscreen = useIsFullscreen(containerRef);
  const [locked, setLocked] = useState(false);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void containerRef.current?.requestFullscreen?.();
    }
  }, []);

  const onNodesChange: OnNodesChange<AppNodeType> = useCallback(
    (changes) =>
      setNodes((nodesSnapshot) => applyNodeChanges(changes, nodesSnapshot)),
    [setNodes],
  );
  const onEdgesChange: OnEdgesChange<AppEdgeType> = useCallback(
    (changes) =>
      setEdges((edgesSnapshot) => applyEdgeChanges(changes, edgesSnapshot)),
    [setEdges],
  );
  const onConnect: OnConnect = useCallback(
    (params) => setEdges((edgesSnapshot) => addEdge(params, edgesSnapshot)),
    [setEdges],
  );

  const isValidConnection: IsValidConnection<AppEdgeType> = useCallback(
    (connection) => {
      const nodes = getNodes();
      const source = nodes.find((n) => n.id === connection.source);
      const target = nodes.find((n) => n.id === connection.target);

      if (source?.type !== StreamInputNodeType) return false;
      if (target?.type !== TranscodingOutputNodeType) return false;
      if (source.data.type !== target.data.type) return false;
      if (getEdges().some((e) => e.target === target.id)) return false;

      return true;
    },
    [getNodes, getEdges],
  );

  const clearAll = useCallback(() => {
    if (!window.confirm(t("page.movies.edit.transcoding.actions.confirmClear")))
      return;
    const { nodes: laidOutNodes, edges: laidOutEdges } = layoutGraph(
      streams,
      [],
    );
    setNodes(laidOutNodes);
    setEdges(laidOutEdges);
    requestAnimationFrame(() => void fitView());
  }, [streams, setNodes, setEdges, fitView, t]);

  const transcodeAll = useCallback(() => {
    // An output without an input is not saved, so it cannot start
    const ids = deriveTranscodingUpdates(getNodes(), getEdges()).map(
      (update) => update.id,
    );
    onPerformMany(ids);
  }, [getNodes, getEdges, onPerformMany]);

  const applyPreset = useCallback(
    (preset: Preset) => {
      const currentNodes = getNodes();
      const currentEdges = getEdges();

      const existing = currentNodes.flatMap((node) => {
        if (node.type !== TranscodingOutputNodeType) return [];
        const incoming = currentEdges.find((e) => e.target === node.id);
        const inputIndex = streamIndexFromNodeId(incoming?.source);
        if (inputIndex === null) return [];
        return [{ ...node.data, inputIndex }];
      });

      const { nodes: laidOutNodes, edges: laidOutEdges } = layoutGraph(
        streams,
        [
          ...existing,
          ...preset.compute(
            streams.filter((s) => getUnsupportedReason(s) === null),
            fileBitrate,
          ),
        ],
      );
      setNodes(laidOutNodes);
      setEdges(laidOutEdges);
      requestAnimationFrame(() => void fitView());
    },
    [streams, fileBitrate, getNodes, getEdges, setNodes, setEdges, fitView],
  );

  const onConnectEnd: OnConnectEnd = useCallback(
    (event, connectionState) => {
      if (connectionState.isValid) return;

      const fromNode = connectionState.fromNode;
      if (fromNode?.type !== StreamInputNodeType) return;

      const point = "changedTouches" in event ? event.changedTouches[0] : event;
      if (!point) return;
      const { clientX, clientY } = point;

      const position = screenToFlowPosition({ x: clientX, y: clientY });
      const { node, edge } = createTranscodingNodeFromStream(
        fromNode.data as StreamInputNode["data"],
        position,
      );

      setNodes((prev) => [...prev, node]);
      setEdges((prev) => [...prev, edge]);
    },
    [screenToFlowPosition, setNodes, setEdges],
  );

  return (
    <PortalContainerProvider value={containerEl}>
      <Card
        ref={setContainerRef}
        className={cn("flex flex-col", className)}
        variant="outlined"
      >
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          sx={{ pl: 1.5, pr: 1, py: 1 }}
        >
          <CameraRollIcon fontSize="small" />
          <Typography variant="subtitle2" sx={{ flexGrow: 1 }}>
            {t("page.movies.edit.transcoding.title")}
          </Typography>
          {frozen && (
            <Chip
              size="small"
              color="info"
              icon={<AcUnitIcon />}
              label={t("page.movies.edit.transcoding.freeze.frozen")}
            />
          )}
          {ready && !frozen && (
            <Stack direction="row" spacing={1}>
              <PresetsMenu onApply={applyPreset} />
              <Button
                size="small"
                variant="outlined"
                color="error"
                startIcon={<DeleteSweepIcon />}
                onClick={clearAll}
              >
                {t("page.movies.edit.transcoding.actions.clearAll")}
              </Button>
              <Button
                size="small"
                variant="contained"
                startIcon={<PlayArrowIcon />}
                onClick={transcodeAll}
              >
                {t("page.movies.edit.transcoding.actions.transcodeAll")}
              </Button>
              <FreezeButton
                movieId={movieId}
                readyCount={readyCount}
                busy={busy}
              />
            </Stack>
          )}
        </Stack>
        <Divider />
        {frozen && (
          <Alert severity="info" icon={<AcUnitIcon />} sx={{ borderRadius: 0 }}>
            {t("page.movies.edit.transcoding.freeze.frozenNotice")}
          </Alert>
        )}
        <div className="relative flex-1">
          {ready ? (
            <ReactFlow
              colorMode="dark"
              style={{ borderRadius: 0 }}
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onConnectEnd={onConnectEnd}
              isValidConnection={isValidConnection}
              deleteKeyCode={frozen ? null : deleteKeyCodes}
              fitView
              // The default of 0.5 stops "Fit view" before a file with many
              // tracks fits
              minZoom={0.05}
              defaultEdgeOptions={defaultEdgeOptions}
              nodeTypes={nodeTypes}
              nodesDraggable={!locked}
              nodesConnectable={!locked && !frozen}
              elementsSelectable={!locked}
              proOptions={{ hideAttribution: true }}
            >
              <Background color="#5e5e5e" variant={BackgroundVariant.Dots} />
              <FlowControls
                locked={locked}
                onLockedChange={setLocked}
                isFullscreen={isFullscreen}
                onToggleFullscreen={toggleFullscreen}
              />
            </ReactFlow>
          ) : (
            <LoadingScreen className="h-full w-full" />
          )}
          <SaveIndicator isSaving={isSaving} savedAt={savedAt} />
        </div>
      </Card>
    </PortalContainerProvider>
  );
}
