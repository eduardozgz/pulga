import { useState } from "react";
import CancelIcon from "@mui/icons-material/Cancel";
import PriorityHighIcon from "@mui/icons-material/PriorityHigh";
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

import type { Upload } from "../upload/upload-manager";
import { cn } from "~/lib/cn";
import { formatSpeed, formatTimeRemaining } from "../upload/format";
import { useUploadManager } from "../upload/upload-manager";
import PosterContainer from "./Poster";

export default function PosterUploading({
  localId: id,
  status,
  filename,
  needsResume,
  onClick,
}: Upload & { onClick?: () => void }) {
  const { t } = useTranslation();
  const { cancelUpload } = useUploadManager();
  const [showCancelDialog, setShowCancelDialog] = useState(false);

  const handleCancelClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowCancelDialog(true);
  };

  const handleCancelConfirm = () => {
    cancelUpload(id);
    setShowCancelDialog(false);
  };

  const handleCancelDialogClose = () => {
    setShowCancelDialog(false);
  };

  return (
    <PosterContainer
      className={cn(
        "relative flex flex-col justify-end overflow-hidden bg-primary/20",
        needsResume && "cursor-pointer",
      )}
      onClick={needsResume ? onClick : undefined}
      disableGradient={true}
    >
      <div
        className={cn(
          "relative w-full transition-[height] duration-500 ease-out",
          needsResume ? "bg-error" : "bg-secondary",
        )}
        style={{ height: `${status.progress}%` }}
      >
        <svg
          className="absolute top-0 left-0 w-[200%] animate-[wave_3s_ease-in-out_infinite]"
          style={{ transform: "translateY(-99%)" }}
          viewBox="0 0 2880 120"
          preserveAspectRatio="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M0,64 C480,96 960,32 1440,64 C1920,96 2400,32 2880,64 L2880,120 L0,120 Z"
            className={cn(needsResume ? "fill-error" : "fill-secondary")}
          />
        </svg>
      </div>

      {/* Cancel button */}
      {
        <Tooltip title={t("page.movies.cancelUploadButtonLabel")}>
          <IconButton
            className="absolute top-2 right-2 z-10"
            size="small"
            onClick={handleCancelClick}
          >
            <CancelIcon className="text-white" fontSize="small" />
          </IconButton>
        </Tooltip>
      }

      {/* Cancel confirmation dialog */}
      <Dialog
        open={showCancelDialog}
        onClose={handleCancelDialogClose}
        aria-labelledby="cancel-upload-dialog-title"
        aria-describedby="cancel-upload-dialog-description"
      >
        <DialogTitle id="cancel-upload-dialog-title">
          {t("page.movies.cancelUpload.title")}
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="cancel-upload-dialog-description">
            {t("page.movies.cancelUpload.message", { filename })}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCancelDialogClose}>
            {t("page.movies.cancelUpload.cancel")}
          </Button>
          <Button
            onClick={handleCancelConfirm}
            color="error"
            variant="contained"
          >
            {t("page.movies.cancelUpload.confirm")}
          </Button>
        </DialogActions>
      </Dialog>

      <div className="absolute top-0 right-0 bottom-0 left-0 flex flex-col items-center justify-center gap-2">
        <span className="x text-4xl">
          {needsResume ? (
            <PriorityHighIcon className="h-8 w-8" />
          ) : (
            `${Math.round(status.progress)}%`
          )}
        </span>

        {/* Show speed and ETA when uploading */}
        {status.isUploading && status.uploadSpeed > 0 && !needsResume && (
          <span className="text-xs text-white mix-blend-overlay">
            {formatSpeed(status.uploadSpeed)}
            {status.timeRemaining > 0 && status.timeRemaining < 86400 && (
              <> · {formatTimeRemaining(status.timeRemaining)}</>
            )}
          </span>
        )}
      </div>

      <div className="absolute right-0 bottom-0 left-0 flex flex-col items-center justify-center gap-1 pb-2">
        <span className="max-w-full overflow-hidden px-2 text-sm text-ellipsis whitespace-nowrap text-white mix-blend-overlay">
          {filename}
        </span>
      </div>
    </PosterContainer>
  );
}
