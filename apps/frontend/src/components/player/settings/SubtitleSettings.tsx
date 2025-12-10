import { useEffect } from "react";
import {
  Box,
  Button,
  Divider,
  FormControl,
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  Radio,
  Select,
  Slider,
  Switch,
  Typography,
} from "@mui/material";
import { useTranslation } from "react-i18next";

import { useTranslatedTrackLanguage } from "../hooks/use-translated-track-language";
import { usePlayerContext } from "../player-context";
import { useSubtitleSettings } from "../subtitle-settings-context";

export function SubtitleSettings() {
  const { t } = useTranslation();
  const { subtitleTracks, activeSubtitleTrack, setActiveSubtitleTrack } =
    usePlayerContext();
  const { settings, updateSetting, resetSettings, setShowPreview } =
    useSubtitleSettings();
  const getTranslatedTrackLanguage = useTranslatedTrackLanguage();

  // Show preview when subtitle settings page is visible
  useEffect(() => {
    setShowPreview(true);
    return () => setShowPreview(false);
  }, [setShowPreview]);

  const fontOptions = [
    { value: "inherit", label: t("player.settings.fonts.inherit") },
    { value: "Arial, sans-serif", label: t("player.settings.fonts.arial") },
    {
      value: "Helvetica, sans-serif",
      label: t("player.settings.fonts.helvetica"),
    },
    {
      value: '"Times New Roman", serif',
      label: t("player.settings.fonts.timesNewRoman"),
    },
    {
      value: '"Courier New", monospace',
      label: t("player.settings.fonts.courier"),
    },
    { value: "Verdana, sans-serif", label: t("player.settings.fonts.verdana") },
    { value: "Georgia, serif", label: t("player.settings.fonts.georgia") },
    {
      value: '"Comic Sans MS", cursive',
      label: t("player.settings.fonts.comicSans"),
    },
    { value: "Impact, fantasy", label: t("player.settings.fonts.impact") },
    { value: "monospace", label: t("player.settings.fonts.monoSpace") },
  ];

  if (subtitleTracks.length === 0) {
    return (
      <List sx={{ py: 1 }}>
        <ListItemButton disabled>
          <ListItemText primary={t("player.settings.noSubtitlesAvailable")} />
        </ListItemButton>
      </List>
    );
  }

  return (
    <List
      sx={{ py: 1, maxHeight: "70vh", overflowY: "auto", overflowX: "hidden" }}
    >
      {/* Subtitle track selection */}
      {subtitleTracks.map((track) => (
        <ListItemButton
          key={track.id}
          onClick={() => setActiveSubtitleTrack(track.id)}
        >
          <ListItemText
            primary={track.name}
            secondary={
              track.language !== "none"
                ? getTranslatedTrackLanguage(track.language)
                : undefined
            }
          />
          <Radio checked={activeSubtitleTrack === track.id} edge="end" />
        </ListItemButton>
      ))}

      <Divider sx={{ my: 2 }} />

      {/* Customization Section */}
      <Box sx={{ px: 2, py: 1 }}>
        <Typography variant="subtitle2" gutterBottom fontWeight="bold">
          {t("player.settings.subtitleCustomization")}
        </Typography>

        {/* Background Color */}
        <Box sx={{ mb: 2 }}>
          <Typography variant="caption" gutterBottom>
            {t("player.settings.backgroundColor")}
          </Typography>
          <Box sx={{ display: "flex", gap: 1, alignItems: "center", mt: 1 }}>
            <input
              type="color"
              value={settings.backgroundColor}
              onChange={(e) => updateSetting("backgroundColor", e.target.value)}
              style={{
                width: 50,
                height: 35,
                border: "1px solid rgba(255,255,255,0.2)",
                borderRadius: 4,
                cursor: "pointer",
              }}
            />
            <Typography variant="body2" sx={{ opacity: 0.7 }}>
              {settings.backgroundColor}
            </Typography>
          </Box>
        </Box>

        {/* Background Opacity */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="caption" gutterBottom>
            {t("player.settings.backgroundOpacity")}
          </Typography>
          <Box sx={{ px: 1, mt: 1 }}>
            <Slider
              value={settings.backgroundOpacity}
              onChange={(_, value) => updateSetting("backgroundOpacity", value)}
              min={0}
              max={1}
              step={0.1}
              valueLabelDisplay="auto"
              valueLabelFormat={(value) => `${Math.round(value * 100)}%`}
              size="small"
            />
          </Box>
        </Box>

        {/* Text Color */}
        <Box sx={{ mb: 2 }}>
          <Typography variant="caption" gutterBottom>
            {t("player.settings.textColor")}
          </Typography>
          <Box sx={{ display: "flex", gap: 1, alignItems: "center", mt: 1 }}>
            <input
              type="color"
              value={settings.textColor}
              onChange={(e) => updateSetting("textColor", e.target.value)}
              style={{
                width: 50,
                height: 35,
                border: "1px solid rgba(255,255,255,0.2)",
                borderRadius: 4,
                cursor: "pointer",
              }}
            />
            <Typography variant="body2" sx={{ opacity: 0.7 }}>
              {settings.textColor}
            </Typography>
          </Box>
        </Box>

        {/* Text Size */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="caption" gutterBottom>
            {t("player.settings.textSize")}
          </Typography>
          <Box sx={{ px: 1, mt: 1 }}>
            <Slider
              value={settings.textSize}
              onChange={(_, value) => updateSetting("textSize", value)}
              min={0.8}
              max={3}
              step={0.1}
              valueLabelDisplay="auto"
              valueLabelFormat={(value) => `${value.toFixed(1)}rem`}
              size="small"
            />
          </Box>
        </Box>

        {/* Font Family */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="caption" gutterBottom>
            {t("player.settings.textFont")}
          </Typography>
          <FormControl fullWidth size="small" sx={{ mt: 1 }}>
            <Select
              value={settings.textFont}
              onChange={(e) => updateSetting("textFont", e.target.value)}
            >
              {fontOptions.map((option) => (
                <MenuItem
                  key={option.value}
                  value={option.value}
                  sx={{ fontFamily: option.value }}
                >
                  {option.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>

        {/* Text Shadow Toggle */}
        <Box
          sx={{
            mb: 2,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Typography variant="caption">
            {t("player.settings.textShadow")}
          </Typography>
          <Switch
            checked={settings.textShadow}
            onChange={(e) => updateSetting("textShadow", e.target.checked)}
            size="small"
          />
        </Box>

        {/* Border Color */}
        <Box sx={{ mb: 2 }}>
          <Typography variant="caption" gutterBottom>
            {t("player.settings.borderColor")}
          </Typography>
          <Box sx={{ display: "flex", gap: 1, alignItems: "center", mt: 1 }}>
            <input
              type="color"
              value={settings.borderColor}
              onChange={(e) => updateSetting("borderColor", e.target.value)}
              style={{
                width: 50,
                height: 35,
                border: "1px solid rgba(255,255,255,0.2)",
                borderRadius: 4,
                cursor: "pointer",
              }}
            />
            <Typography variant="body2" sx={{ opacity: 0.7 }}>
              {settings.borderColor}
            </Typography>
          </Box>
        </Box>

        {/* Border Width */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="caption" gutterBottom>
            {t("player.settings.borderWidth")}
          </Typography>
          <Box sx={{ px: 1, mt: 1 }}>
            <Slider
              value={settings.borderWidth}
              onChange={(_, value) => updateSetting("borderWidth", value)}
              min={0}
              max={4}
              step={0.5}
              valueLabelDisplay="auto"
              valueLabelFormat={(value) => `${value}px`}
              size="small"
            />
          </Box>
        </Box>

        {/* Reset Button */}
        <Button
          onClick={resetSettings}
          variant="outlined"
          size="small"
          fullWidth
          sx={{ mt: 1 }}
        >
          {t("player.settings.resetToDefaults")}
        </Button>
      </Box>
    </List>
  );
}
