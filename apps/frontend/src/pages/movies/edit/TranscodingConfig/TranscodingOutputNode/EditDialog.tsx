import type z from "zod";
import { useState } from "react";
import LinkIcon from "@mui/icons-material/Link";
import LinkOffIcon from "@mui/icons-material/LinkOff";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Tooltip,
} from "@mui/material";
import { useTranslation } from "react-i18next";

import type { transcodingSchema } from "@app/common/schemas/transcodings";
import {
  AUDIO_BITRATE_PER_CHANNEL,
  BITRATE,
  OUTPUT_SIZE,
} from "@app/common/schemas/transcodings";

import { codecOptionsByType, editableFieldsByType } from "../mediaTypeMeta";
import { usePortalContainer } from "../PortalContainerContext";

type TranscodingSchema = z.infer<typeof transcodingSchema.object>;
type Settings = TranscodingSchema["settings"];

const MBPS = 1_000_000;
const KBPS = 1000;

interface Size {
  width: number;
  height: number;
}

// The same rounding as the presets
const toEven = (value: number) => Math.round(value) & ~1;

function hasRatioOf(source: Size, { width, height }: Settings) {
  if (width == null && height == null) return true;
  if (width == null || height == null) return false;
  const ratio = source.width / source.height;
  return toEven(height * ratio) === width || toEven(width / ratio) === height;
}

export function EditDialog({
  open,
  data,
  sourceSize,
  onClose,
  onSave,
}: {
  open: boolean;
  data: TranscodingSchema;
  sourceSize: Size | null;
  onClose: () => void;
  onSave: (patch: { name: string; settings: Settings }) => void;
}) {
  const { t } = useTranslation();
  const container = usePortalContainer();
  const [name, setName] = useState(data.name);
  const [settings, setSettings] = useState<Settings>(data.settings);
  const [keepRatio, setKeepRatio] = useState(
    () => sourceSize !== null && hasRatioOf(sourceSize, data.settings),
  );
  const fields = editableFieldsByType[data.type];
  const codecs = codecOptionsByType[data.type];
  // The option lists open inside the editor, so they stay visible when the
  // editor is in fullscreen
  const menuProps = { MenuProps: { container } };

  const update = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setSettings((s) => ({ ...s, [key]: value }));

  const ratio = sourceSize ? sourceSize.width / sourceSize.height : null;

  const setWidth = (width: number | null, keep = keepRatio) =>
    setSettings((s) => {
      if (!keep || ratio === null) return { ...s, width };
      return {
        ...s,
        width,
        height: width === null ? null : toEven(width / ratio),
      };
    });

  const setHeight = (height: number | null) =>
    setSettings((s) => {
      if (!keepRatio || ratio === null) return { ...s, height };
      return {
        ...s,
        width: height === null ? null : toEven(height * ratio),
        height,
      };
    });

  const isAudio = data.type === "AUDIO";
  const bitrateUnit = isAudio ? KBPS : MBPS;
  const bitrateRange = BITRATE[data.type];
  const bitrateInvalid =
    bitrateRange !== null &&
    settings.bitrate != null &&
    (settings.bitrate < bitrateRange.min ||
      settings.bitrate > bitrateRange.max);
  let bitrateHelp: string | undefined;
  if (bitrateInvalid) {
    bitrateHelp = t("page.movies.edit.transcoding.editDialog.range", {
      min: bitrateRange.min / bitrateUnit,
      max: bitrateRange.max / bitrateUnit,
    });
  } else if (isAudio) {
    bitrateHelp = t(
      "page.movies.edit.transcoding.editDialog.bitrateHelpAudio",
      {
        kbps: AUDIO_BITRATE_PER_CHANNEL / KBPS,
      },
    );
  } else {
    bitrateHelp = t("page.movies.edit.transcoding.editDialog.bitrateHelp");
  }

  const outOfRange = (size: number | null) =>
    size !== null && (size < OUTPUT_SIZE.min || size > OUTPUT_SIZE.max);
  const sizeHelp = t("page.movies.edit.transcoding.editDialog.range", {
    min: OUTPUT_SIZE.min,
    max: OUTPUT_SIZE.max,
  });
  // The encoder scales only when it has both
  const sizeInvalid =
    outOfRange(settings.width) ||
    outOfRange(settings.height) ||
    (settings.width === null) !== (settings.height === null);

  const submit = () => {
    onSave({
      name,
      settings: {
        ...settings,
        width: settings.width === null ? null : toEven(settings.width),
        height: settings.height === null ? null : toEven(settings.height),
      },
    });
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

          {bitrateRange && (
            <TextField
              label={t(
                isAudio
                  ? "page.movies.edit.transcoding.editDialog.bitrateKbps"
                  : "page.movies.edit.transcoding.editDialog.bitrateMbps",
              )}
              type="number"
              size="small"
              value={
                settings.bitrate == null ? "" : settings.bitrate / bitrateUnit
              }
              onChange={(e) =>
                update(
                  "bitrate",
                  e.target.value === ""
                    ? null
                    : Math.round(Number(e.target.value) * bitrateUnit),
                )
              }
              error={bitrateInvalid}
              helperText={bitrateHelp}
              fullWidth
            />
          )}

          {fields.includes("width") && fields.includes("height") && (
            <Stack
              direction="row"
              spacing={1}
              // With a gap, the icon can have its own top margin
              useFlexGap
              sx={{ alignItems: "flex-start" }}
            >
              <TextField
                label={t("page.movies.edit.transcoding.editDialog.width")}
                type="number"
                size="small"
                value={settings.width ?? ""}
                onChange={(e) =>
                  setWidth(
                    e.target.value === "" ? null : Number(e.target.value),
                  )
                }
                placeholder={sourceSize ? `${sourceSize.width}` : undefined}
                slotProps={{ inputLabel: { shrink: true } }}
                error={outOfRange(settings.width)}
                helperText={outOfRange(settings.width) ? sizeHelp : undefined}
                fullWidth
              />
              {sourceSize && (
                <Tooltip
                  title={t(
                    "page.movies.edit.transcoding.editDialog.keepAspectRatio",
                  )}
                  slotProps={{ popper: { container: container ?? undefined } }}
                >
                  <IconButton
                    size="small"
                    color={keepRatio ? "primary" : "default"}
                    // Centred on the fields, also when one shows an error
                    sx={{ mt: "3px" }}
                    aria-pressed={keepRatio}
                    onClick={() => {
                      setKeepRatio(!keepRatio);
                      setWidth(settings.width, !keepRatio);
                    }}
                  >
                    {keepRatio ? <LinkIcon /> : <LinkOffIcon />}
                  </IconButton>
                </Tooltip>
              )}
              <TextField
                label={t("page.movies.edit.transcoding.editDialog.height")}
                type="number"
                size="small"
                value={settings.height ?? ""}
                onChange={(e) =>
                  setHeight(
                    e.target.value === "" ? null : Number(e.target.value),
                  )
                }
                placeholder={sourceSize ? `${sourceSize.height}` : undefined}
                slotProps={{ inputLabel: { shrink: true } }}
                error={outOfRange(settings.height)}
                helperText={outOfRange(settings.height) ? sizeHelp : undefined}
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
        <Button
          onClick={submit}
          variant="contained"
          disabled={sizeInvalid || bitrateInvalid}
        >
          {t("page.movies.edit.transcoding.editDialog.save")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
