import { useEffect, useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { Card, CircularProgress, Fade } from "@mui/material";
import { useTranslation } from "react-i18next";

const SAVING_DELAY_MS = 400;
const SAVED_VISIBLE_MS = 1500;

export function SaveIndicator({
  isSaving,
  savedAt,
}: {
  isSaving: boolean;
  savedAt: number | null;
}) {
  const { t } = useTranslation();
  const [showSaving, setShowSaving] = useState(false);
  const [showSaved, setShowSaved] = useState(false);

  useEffect(() => {
    if (!isSaving) {
      // Deferred to a microtask so we're not setting state synchronously
      // inside the effect body.
      const cancel = queueSetter(() => setShowSaving(false));
      return cancel;
    }
    const id = setTimeout(() => setShowSaving(true), SAVING_DELAY_MS);
    return () => clearTimeout(id);
  }, [isSaving]);

  useEffect(() => {
    if (savedAt === null) return;
    const showId = queueSetter(() => setShowSaved(true));
    const hideId = setTimeout(() => setShowSaved(false), SAVED_VISIBLE_MS);
    return () => {
      showId();
      clearTimeout(hideId);
    };
  }, [savedAt]);

  const visible = showSaving || showSaved;

  return (
    <Fade in={visible}>
      <Card
        className="absolute right-0 bottom-0 z-30 rounded-tl-sm border-r-0 border-b-0 p-2"
        variant="outlined"
        square
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          bgcolor: "success.main",
          color: "success.contrastText",
          borderColor: "success.dark",
        }}
      >
        {showSaving ? (
          <CircularProgress size={14} thickness={6} color="inherit" />
        ) : (
          <CheckCircleIcon fontSize="small" />
        )}
        {showSaving
          ? t("page.movies.edit.transcoding.save.saving")
          : t("page.movies.edit.transcoding.save.saved")}
      </Card>
    </Fade>
  );
}

// Schedules a state update on the next microtask so setState doesn't run
// synchronously inside the effect body. Returns a cancel fn.
function queueSetter(fn: () => void) {
  let cancelled = false;
  queueMicrotask(() => {
    if (!cancelled) fn();
  });
  return () => {
    cancelled = true;
  };
}
