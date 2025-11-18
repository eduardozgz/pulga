import { useState } from "react";
import { PlayArrow as PlayIcon, Stop as StopIcon } from "@mui/icons-material";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  Tooltip,
} from "@mui/material";
import { useTranslation } from "react-i18next";

import { useGateway } from "~/lib/gateway/gateway";

interface SessionControlButtonProps {
  roomId: string;
  movieId: string | null;
  className?: string;
}

export default function SessionControlButton({
  roomId: _roomId,
  movieId,
  className,
}: SessionControlButtonProps) {
  const { t } = useTranslation();
  const {
    roomManager: { state, setState },
  } = useGateway();
  const [confirmDialogOpen, setConfirmDialogOpen] = useState<
    "start" | "stop" | null
  >(null);

  const handleToggleSession = (action: "start" | "stop") => {
    setState({
      onWaitingRoom: action === "stop",
      playing: action === "start",
      timestamp: 0,
      timestampIssueDate: new Date(),
    });
    setConfirmDialogOpen(null);
  };

  const handleButtonClick = () => {
    // Prevent starting if no movie is selected
    if (state.onWaitingRoom && !movieId) {
      return;
    }
    setConfirmDialogOpen(state.onWaitingRoom ? "start" : "stop");
  };

  const isStartDisabled = state.onWaitingRoom && !movieId;

  return (
    <>
      <Tooltip
        title={
          isStartDisabled ? t("page.rooms.room.session.noMovieSelected") : ""
        }
      >
        <span>
          <IconButton
            className={className}
            color="inherit"
            onClick={handleButtonClick}
            disabled={isStartDisabled}
            aria-label={
              state.onWaitingRoom
                ? t("page.rooms.room.session.start")
                : t("page.rooms.room.session.stop")
            }
          >
            {state.onWaitingRoom ? <PlayIcon /> : <StopIcon />}
          </IconButton>
        </span>
      </Tooltip>

      <Dialog
        open={confirmDialogOpen !== null}
        onClose={() => setConfirmDialogOpen(null)}
      >
        <DialogTitle>
          {confirmDialogOpen === "start"
            ? t("page.rooms.room.session.confirmStart.title")
            : t("page.rooms.room.session.confirmStop.title")}
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            {confirmDialogOpen === "start"
              ? t("page.rooms.room.session.confirmStart.message")
              : t("page.rooms.room.session.confirmStop.message")}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDialogOpen(null)}>
            {t("page.rooms.room.session.cancel")}
          </Button>
          <Button
            onClick={() => handleToggleSession(confirmDialogOpen ?? "start")}
            variant="contained"
            color={confirmDialogOpen === "start" ? "primary" : "error"}
            autoFocus
          >
            {confirmDialogOpen === "start"
              ? t("page.rooms.room.session.confirmStart.confirm")
              : t("page.rooms.room.session.confirmStop.confirm")}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
