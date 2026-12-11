import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import ScheduleIcon from "@mui/icons-material/Schedule";
import { Box, CircularProgress, Tooltip } from "@mui/material";
import { useTranslation } from "react-i18next";

import { usePortalContainer } from "../PortalContainerContext";

export function StatusIndicator({
  isCompleted,
  isTranscoding,
  isWaiting,
  hasFailed,
  failureMessage,
  percent,
}: {
  isCompleted: boolean;
  isTranscoding: boolean;
  isWaiting: boolean;
  hasFailed: boolean;
  failureMessage: string | null;
  percent: number;
}) {
  const { t } = useTranslation();
  const container = usePortalContainer();
  const popperProps = { container: container ?? undefined };

  if (hasFailed) {
    return (
      <Tooltip
        title={
          failureMessage ?? t("page.movies.edit.transcoding.node.status.failed")
        }
        arrow
        slotProps={{ popper: popperProps }}
      >
        <ErrorIcon fontSize="small" sx={{ color: "error.main" }} />
      </Tooltip>
    );
  }
  if (isCompleted) {
    return (
      <Tooltip
        title={t("page.movies.edit.transcoding.node.status.ready")}
        arrow
        slotProps={{ popper: popperProps }}
      >
        <CheckCircleIcon fontSize="small" color="inherit" />
      </Tooltip>
    );
  }
  if (isTranscoding && isWaiting) {
    return (
      <Tooltip
        title={t("page.movies.edit.transcoding.node.status.queued")}
        arrow
        slotProps={{ popper: popperProps }}
      >
        <ScheduleIcon fontSize="small" color="inherit" />
      </Tooltip>
    );
  }
  if (isTranscoding) {
    return (
      <Tooltip
        title={t("page.movies.edit.transcoding.node.status.progress", {
          percent: Math.round(percent),
        })}
        arrow
        slotProps={{ popper: popperProps }}
      >
        <Box sx={{ display: "flex", position: "relative" }}>
          <CircularProgress
            variant="determinate"
            value={100}
            size={16}
            thickness={6}
            color="inherit"
            sx={{ position: "absolute", opacity: 0.45 }}
          />
          <CircularProgress
            variant="determinate"
            value={percent}
            size={16}
            thickness={6}
            color="inherit"
          />
        </Box>
      </Tooltip>
    );
  }
  return (
    <Tooltip
      title={t("page.movies.edit.transcoding.node.status.notReady")}
      arrow
      slotProps={{ popper: popperProps }}
    >
      <RadioButtonUncheckedIcon
        fontSize="small"
        sx={{ color: "text.disabled" }}
      />
    </Tooltip>
  );
}
