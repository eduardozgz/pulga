import { forwardRef, useImperativeHandle, useState } from "react";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import WarningIcon from "@mui/icons-material/Warning";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";
import { Trans, useTranslation } from "react-i18next";

import type { Upload } from "./upload-manager";
import { formatFileSize } from "./format";
import { useUploadManager } from "./upload-manager";

export interface UploadDialogRef {
  open: (upload?: Upload) => void;
}

const UploadDialog = forwardRef<UploadDialogRef>((_, ref) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [resumingUpload, setResumingUpload] = useState<Upload | null>(null);
  const [showMismatchWarning, setShowMismatchWarning] = useState(false);
  const [filenameMismatchOverride, setFilenameMismatchOverride] =
    useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const { startUpload, resumeUpload } = useUploadManager();

  useImperativeHandle(ref, () => ({
    open: (upload?: Upload) => {
      if (upload && !upload.needsResume) {
        return;
      }

      setIsOpen(true);
      setResumingUpload(upload ?? null);
      setSelectedFile(null);
      setShowMismatchWarning(false);
      setFilenameMismatchOverride(false);
      setValidationError(null);
    },
  }));

  const handleClose = () => {
    setIsOpen(false);
    setSelectedFile(null);
    setResumingUpload(null);
    setShowMismatchWarning(false);
    setFilenameMismatchOverride(false);
    setValidationError(null);
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setValidationError(null);

    // Check if file name matches when resuming
    if (resumingUpload && file.name !== resumingUpload.filename) {
      setShowMismatchWarning(true);
      setFilenameMismatchOverride(false);
    } else {
      setShowMismatchWarning(false);
      setFilenameMismatchOverride(false);
    }

    setSelectedFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    // Require explicit override for filename mismatch
    if (showMismatchWarning && !filenameMismatchOverride) {
      return;
    }

    // Close dialog immediately
    setIsOpen(false);

    try {
      if (resumingUpload) {
        // Resume existing upload
        await resumeUpload(resumingUpload, selectedFile);
      } else {
        // Start new upload
        await startUpload(selectedFile);
      }
    } finally {
      // Reset local state
      setSelectedFile(null);
      setResumingUpload(null);
      setShowMismatchWarning(false);
      setFilenameMismatchOverride(false);
      setValidationError(null);
    }
  };

  const canUpload =
    selectedFile &&
    (!showMismatchWarning || filenameMismatchOverride) &&
    !validationError;

  return (
    <Dialog open={isOpen} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        {resumingUpload
          ? t("page.movies.uploadDialog.titleResume")
          : t("page.movies.uploadDialog.titleNew")}
      </DialogTitle>
      <DialogContent>
        <Box className="flex flex-col gap-4 py-4">
          {resumingUpload && (
            <Alert severity="info" icon={false}>
              <Typography variant="body2">
                {t("page.movies.uploadDialog.resumingUpload")}{" "}
                <strong>{resumingUpload.filename}</strong>
              </Typography>
              {resumingUpload.error && (
                <Typography variant="caption" color="error">
                  {t("page.movies.uploadDialog.previousError")}{" "}
                  {resumingUpload.error}
                </Typography>
              )}
            </Alert>
          )}

          {validationError && (
            <Alert severity="error">
              <Typography variant="body2">{validationError}</Typography>
            </Alert>
          )}

          {selectedFile && !validationError && (
            <Box>
              <Typography variant="body2" color="textSecondary">
                {t("page.movies.uploadDialog.selectedFile")}
              </Typography>
              <Typography variant="body1">{selectedFile.name}</Typography>
              <Typography variant="caption" color="textSecondary">
                {formatFileSize(selectedFile.size)}
              </Typography>
            </Box>
          )}

          {showMismatchWarning && (
            <Alert severity="warning" icon={<WarningIcon />}>
              <Typography variant="body2" gutterBottom>
                <Trans
                  i18nKey="page.movies.uploadDialog.filenameMismatch.warning"
                  values={{
                    selectedFile: selectedFile?.name,
                    originalFile: resumingUpload?.filename,
                  }}
                  components={{ strong: <strong /> }}
                />
              </Typography>
              {!filenameMismatchOverride && (
                <div className="mt-2 flex flex-col gap-2 *:flex-1 sm:flex-row">
                  <Button
                    component="label"
                    size="small"
                    variant="outlined"
                    startIcon={<UploadFileIcon />}
                  >
                    {t("page.movies.uploadDialog.changeFile")}
                    <input
                      type="file"
                      hidden
                      onChange={handleFileSelect}
                      accept="video/*"
                    />
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    color="warning"
                    onClick={() => setFilenameMismatchOverride(true)}
                  >
                    {t(
                      "page.movies.uploadDialog.filenameMismatch.continueAnyway",
                    )}
                  </Button>
                </div>
              )}
            </Alert>
          )}

          {!selectedFile && (
            <Button
              component="label"
              variant="outlined"
              startIcon={<UploadFileIcon />}
              className="h-32"
            >
              {t("page.movies.uploadDialog.selectFile")}
              <input
                type="file"
                hidden
                onChange={handleFileSelect}
                accept="video/*"
              />
            </Button>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose}>
          {t("page.movies.uploadDialog.cancel")}
        </Button>
        {canUpload && (
          <Button onClick={handleUpload} variant="contained">
            {resumingUpload
              ? t("page.movies.uploadDialog.resumeUpload")
              : t("page.movies.uploadDialog.upload")}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
});

UploadDialog.displayName = "UploadDialog";

export default UploadDialog;
