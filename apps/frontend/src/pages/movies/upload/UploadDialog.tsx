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
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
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
      setSelectedFiles([]);
      setShowMismatchWarning(false);
      setFilenameMismatchOverride(false);
      setValidationError(null);
    },
  }));

  const handleClose = () => {
    setIsOpen(false);
    setSelectedFiles([]);
    setResumingUpload(null);
    setShowMismatchWarning(false);
    setFilenameMismatchOverride(false);
    setValidationError(null);
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    const filesArray = Array.from(files);
    setValidationError(null);

    // Check if file name matches when resuming (only relevant for single file resume)
    if (
      resumingUpload &&
      filesArray.length === 1 &&
      filesArray[0] &&
      filesArray[0].name !== resumingUpload.filename
    ) {
      setShowMismatchWarning(true);
      setFilenameMismatchOverride(false);
    } else {
      setShowMismatchWarning(false);
      setFilenameMismatchOverride(false);
    }

    setSelectedFiles(filesArray);
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0) return;

    // Require explicit override for filename mismatch
    if (showMismatchWarning && !filenameMismatchOverride) {
      return;
    }

    // Close dialog immediately
    setIsOpen(false);

    try {
      if (resumingUpload && selectedFiles[0]) {
        // Resume existing upload (single file only)
        await resumeUpload(resumingUpload, selectedFiles[0]);
      } else {
        // Start new uploads for all selected files
        await Promise.all(selectedFiles.map((file) => startUpload(file)));
      }
    } finally {
      // Reset local state
      setSelectedFiles([]);
      setResumingUpload(null);
      setShowMismatchWarning(false);
      setFilenameMismatchOverride(false);
      setValidationError(null);
    }
  };

  const canUpload =
    selectedFiles.length > 0 &&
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

          {selectedFiles.length > 0 && !validationError && (
            <Box>
              <Typography variant="body2" color="textSecondary">
                {selectedFiles.length === 1
                  ? t("page.movies.uploadDialog.selectedFile")
                  : t("page.movies.uploadDialog.selectedFiles", {
                      count: selectedFiles.length,
                    })}
              </Typography>
              {selectedFiles.map((file, index) => (
                <Box key={index} sx={{ mt: 1 }}>
                  <Typography variant="body1">{file.name}</Typography>
                  <Typography variant="caption" color="textSecondary">
                    {formatFileSize(file.size)}
                  </Typography>
                </Box>
              ))}
              {selectedFiles.length > 1 && (
                <Typography
                  variant="caption"
                  color="textSecondary"
                  sx={{ mt: 1, display: "block" }}
                >
                  {t("page.movies.uploadDialog.totalSize")}{" "}
                  {formatFileSize(
                    selectedFiles.reduce((sum, file) => sum + file.size, 0),
                  )}
                </Typography>
              )}
            </Box>
          )}

          {showMismatchWarning && (
            <Alert severity="warning" icon={<WarningIcon />}>
              <Typography variant="body2" gutterBottom>
                <Trans
                  i18nKey="page.movies.uploadDialog.filenameMismatch.warning"
                  values={{
                    selectedFile: selectedFiles[0]?.name,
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
                      multiple={false}
                      onChange={handleFileSelect}
                      accept="video/*,audio/*"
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

          {selectedFiles.length === 0 && (
            <Button
              component="label"
              variant="outlined"
              startIcon={<UploadFileIcon />}
              className="h-32"
            >
              {resumingUpload
                ? t("page.movies.uploadDialog.selectFile")
                : t("page.movies.uploadDialog.selectFiles")}
              <input
                type="file"
                hidden
                multiple={!resumingUpload}
                onChange={handleFileSelect}
                accept="video/*,audio/*"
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
              : selectedFiles.length === 1
                ? t("page.movies.uploadDialog.upload")
                : t("page.movies.uploadDialog.uploadMultiple", {
                    count: selectedFiles.length,
                  })}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
});

UploadDialog.displayName = "UploadDialog";

export default UploadDialog;
