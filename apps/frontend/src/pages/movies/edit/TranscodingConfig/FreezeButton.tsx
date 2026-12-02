import { useState } from "react";
import AcUnitIcon from "@mui/icons-material/AcUnit";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Tooltip,
} from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { useTranslation } from "react-i18next";

import { api } from "~/lib/api";
import { usePortalContainer } from "./PortalContainerContext";

export function FreezeButton({
  movieId,
  readyCount,
  busy,
}: {
  movieId: string;
  readyCount: number;
  busy: boolean;
}) {
  const { t } = useTranslation();
  const container = usePortalContainer();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  // The dialog counts the saved outputs, the nodes can be out of date
  const { data: saved } = useQuery({
    ...api.transcoding.get.queryOptions(movieId),
    enabled: open,
    staleTime: 0,
  });
  const savedReady = saved?.filter((item) => item.ready).length ?? 0;
  const { mutate: freeze, isPending } = useMutation(
    api.transcoding.freeze.mutationOptions()({
      onSuccess: async () => {
        setOpen(false);
        enqueueSnackbar(t("page.movies.edit.transcoding.freeze.success"), {
          variant: "success",
        });
        await queryClient.invalidateQueries({
          queryKey: api.transcoding.getFrozen.queryKey(movieId),
        });
      },
    }),
  );

  // Freezing deletes the upload: without a ready output the movie could never
  // play, and a running job or save would fail
  const disabledReason =
    readyCount === 0
      ? t("page.movies.edit.transcoding.freeze.needsReady")
      : busy
        ? t("page.movies.edit.transcoding.freeze.busy")
        : null;

  return (
    <>
      <Tooltip
        title={disabledReason ?? ""}
        slotProps={{ popper: { container: container ?? undefined } }}
      >
        <span>
          <Button
            size="small"
            variant="outlined"
            color="info"
            startIcon={<AcUnitIcon />}
            disabled={disabledReason !== null}
            onClick={() => setOpen(true)}
          >
            {t("page.movies.edit.transcoding.actions.freeze")}
          </Button>
        </span>
      </Tooltip>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="xs"
        fullWidth
        container={container}
      >
        <DialogTitle>
          {t("page.movies.edit.transcoding.freeze.confirmTitle")}
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            {t("page.movies.edit.transcoding.freeze.confirmText")}
          </DialogContentText>
          {saved && (
            <DialogContentText sx={{ mt: 2 }}>
              {t("page.movies.edit.transcoding.freeze.readyCount", {
                ready: savedReady,
                total: saved.length,
              })}
            </DialogContentText>
          )}
          {saved && savedReady < saved.length && (
            <DialogContentText sx={{ color: "warning.main" }}>
              {t("page.movies.edit.transcoding.freeze.notReadyWarning")}
            </DialogContentText>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>
            {t("page.movies.edit.transcoding.freeze.cancel")}
          </Button>
          <Button
            variant="contained"
            color="error"
            startIcon={<AcUnitIcon />}
            disabled={isPending || savedReady === 0}
            onClick={() => freeze(movieId)}
          >
            {t("page.movies.edit.transcoding.freeze.confirm")}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
