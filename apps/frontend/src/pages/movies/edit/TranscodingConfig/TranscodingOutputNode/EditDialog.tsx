import type z from "zod";
import { useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  TextField,
} from "@mui/material";
import { useTranslation } from "react-i18next";

import type { transcodingSchema } from "@app/common/schemas/transcodings";

import { codecOptionsByType, editableFieldsByType } from "../mediaTypeMeta";
import { usePortalContainer } from "../PortalContainerContext";

type TranscodingSchema = z.infer<typeof transcodingSchema.object>;
type Settings = TranscodingSchema["settings"];

const MBPS = 1_000_000;

export function EditDialog({
  open,
  data,
  onClose,
  onSave,
}: {
  open: boolean;
  data: TranscodingSchema;
  onClose: () => void;
  onSave: (patch: { name: string; settings: Settings }) => void;
}) {
  const { t } = useTranslation();
  const container = usePortalContainer();
  const [name, setName] = useState(data.name);
  const [settings, setSettings] = useState<Settings>(data.settings);
  const fields = editableFieldsByType[data.type];
  const codecs = codecOptionsByType[data.type];
  // The option lists open inside the editor, so they stay visible when the
  // editor is in fullscreen
  const menuProps = { MenuProps: { container } };

  const update = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setSettings((s) => ({ ...s, [key]: value }));

  const submit = () => {
    onSave({ name, settings });
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      container={container}
    >
      <DialogTitle>
        {t("page.movies.edit.transcoding.editDialog.title")}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            label={t("page.movies.edit.transcoding.editDialog.name")}
            size="small"
            value={name}
            onChange={(e) => setName(e.target.value)}
            fullWidth
          />

          {fields.includes("codec") && (
            <TextField
              select
              label={t("page.movies.edit.transcoding.fields.codec")}
              size="small"
              value={settings.codec}
              onChange={(e) => update("codec", e.target.value)}
              disabled={codecs.length <= 1}
              slotProps={{ select: menuProps }}
              helperText={
                codecs.length <= 1
                  ? t(
                      "page.movies.edit.transcoding.editDialog.codecSingleOption",
                    )
                  : undefined
              }
              fullWidth
            >
              {codecs.map((c) => (
                <MenuItem key={c} value={c}>
                  {c}
                </MenuItem>
              ))}
            </TextField>
          )}

          {fields.includes("bitrate") && (
            <TextField
              label={t("page.movies.edit.transcoding.editDialog.bitrateMbps")}
              type="number"
              size="small"
              value={settings.bitrate == null ? "" : settings.bitrate / MBPS}
              onChange={(e) =>
                update(
                  "bitrate",
                  e.target.value === ""
                    ? null
                    : Math.round(Number(e.target.value) * MBPS),
                )
              }
              helperText={t(
                "page.movies.edit.transcoding.editDialog.bitrateHelp",
              )}
              fullWidth
            />
          )}

          {fields.includes("width") && fields.includes("height") && (
            <Stack direction="row" spacing={1}>
              <TextField
                label={t("page.movies.edit.transcoding.editDialog.width")}
                type="number"
                size="small"
                value={settings.width ?? ""}
                onChange={(e) =>
                  update(
                    "width",
                    e.target.value === "" ? null : Number(e.target.value),
                  )
                }
                fullWidth
              />
              <TextField
                label={t("page.movies.edit.transcoding.editDialog.height")}
                type="number"
                size="small"
                value={settings.height ?? ""}
                onChange={(e) =>
                  update(
                    "height",
                    e.target.value === "" ? null : Number(e.target.value),
                  )
                }
                fullWidth
              />
            </Stack>
          )}

          {fields.includes("hdrToSdr") && (
            <FormControlLabel
              control={
                <Switch
                  checked={settings.hdrToSdr ?? false}
                  onChange={(e) => update("hdrToSdr", e.target.checked)}
                />
              }
              label={t(
                "page.movies.edit.transcoding.editDialog.toneMappingLabel",
              )}
            />
          )}

          {fields.includes("audioChannels") && (
            <TextField
              select
              label={t("page.movies.edit.transcoding.editDialog.channelsLabel")}
              size="small"
              value={settings.audioChannels ?? ""}
              onChange={(e) =>
                update(
                  "audioChannels",
                  e.target.value === "" ? null : Number(e.target.value),
                )
              }
              slotProps={{
                // The empty value is the passthrough option, show its text
                select: { ...menuProps, displayEmpty: true },
                inputLabel: { shrink: true },
              }}
              fullWidth
            >
              <MenuItem value="">
                {t(
                  "page.movies.edit.transcoding.editDialog.channelPassthrough",
                )}
              </MenuItem>
              <MenuItem value={1}>
                {t("page.movies.edit.transcoding.editDialog.channelMono")}
              </MenuItem>
              <MenuItem value={2}>
                {t("page.movies.edit.transcoding.editDialog.channelStereo")}
              </MenuItem>
              <MenuItem value={6}>
                {t("page.movies.edit.transcoding.editDialog.channel51")}
              </MenuItem>
              <MenuItem value={8}>
                {t("page.movies.edit.transcoding.editDialog.channel71")}
              </MenuItem>
            </TextField>
          )}

          {fields.includes("audioNormalize") && (
            <FormControlLabel
              control={
                <Switch
                  checked={settings.audioNormalize ?? false}
                  onChange={(e) => update("audioNormalize", e.target.checked)}
                />
              }
              label={t(
                "page.movies.edit.transcoding.editDialog.normalizeLoudness",
              )}
            />
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>
          {t("page.movies.edit.transcoding.editDialog.cancel")}
        </Button>
        <Button onClick={submit} variant="contained">
          {t("page.movies.edit.transcoding.editDialog.save")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
