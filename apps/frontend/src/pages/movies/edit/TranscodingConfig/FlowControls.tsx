import CenterFocusStrongIcon from "@mui/icons-material/CenterFocusStrong";
import FullscreenIcon from "@mui/icons-material/Fullscreen";
import FullscreenExitIcon from "@mui/icons-material/FullscreenExit";
import LockIcon from "@mui/icons-material/Lock";
import LockOpenIcon from "@mui/icons-material/LockOpen";
import ZoomInIcon from "@mui/icons-material/ZoomIn";
import ZoomOutIcon from "@mui/icons-material/ZoomOut";
import { Divider, IconButton, Paper, Tooltip } from "@mui/material";
import { Panel, useReactFlow } from "@xyflow/react";
import { useTranslation } from "react-i18next";

import { usePortalContainer } from "./PortalContainerContext";

export function FlowControls({
  locked,
  onLockedChange,
  isFullscreen,
  onToggleFullscreen,
}: {
  locked: boolean;
  onLockedChange: (locked: boolean) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}) {
  const { t } = useTranslation();
  const { zoomIn, zoomOut, fitView } = useReactFlow();

  return (
    <Panel position="bottom-left">
      <Paper
        variant="outlined"
        sx={{
          display: "flex",
          flexDirection: "column",
          bgcolor: "background.paper",
        }}
      >
        <ControlButton
          label={t("page.movies.edit.transcoding.flowControls.zoomIn")}
          onClick={() => void zoomIn()}
          icon={<ZoomInIcon fontSize="small" />}
        />
        <ControlButton
          label={t("page.movies.edit.transcoding.flowControls.zoomOut")}
          onClick={() => void zoomOut()}
          icon={<ZoomOutIcon fontSize="small" />}
        />
        <ControlButton
          label={t("page.movies.edit.transcoding.flowControls.fitView")}
          onClick={() => void fitView()}
          icon={<CenterFocusStrongIcon fontSize="small" />}
        />
        <Divider flexItem />
        <ControlButton
          label={
            locked
              ? t("page.movies.edit.transcoding.flowControls.unlock")
              : t("page.movies.edit.transcoding.flowControls.lock")
          }
          onClick={() => onLockedChange(!locked)}
          icon={
            locked ? (
              <LockIcon fontSize="small" />
            ) : (
              <LockOpenIcon fontSize="small" />
            )
          }
        />
        <ControlButton
          label={
            isFullscreen
              ? t("page.movies.edit.transcoding.flowControls.exitFullscreen")
              : t("page.movies.edit.transcoding.flowControls.enterFullscreen")
          }
          onClick={onToggleFullscreen}
          icon={
            isFullscreen ? (
              <FullscreenExitIcon fontSize="small" />
            ) : (
              <FullscreenIcon fontSize="small" />
            )
          }
        />
      </Paper>
    </Panel>
  );
}

function ControlButton({
  label,
  onClick,
  icon,
}: {
  label: string;
  onClick: () => void;
  icon: React.ReactNode;
}) {
  const container = usePortalContainer();
  return (
    <Tooltip
      title={label}
      placement="right"
      slotProps={{ popper: { container: container ?? undefined } }}
    >
      <IconButton
        onClick={onClick}
        size="small"
        aria-label={label}
        sx={{ borderRadius: 0 }}
      >
        {icon}
      </IconButton>
    </Tooltip>
  );
}
