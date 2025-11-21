import { Box, Button, List, Slider, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";

import { useChatSettings } from "./chat-settings-context";

export function ChatSettings() {
  const { t } = useTranslation();
  const { settings, updateSetting, resetSettings } = useChatSettings();

  return (
    <List
      sx={{ py: 1, maxHeight: "70vh", overflowY: "auto", overflowX: "hidden" }}
    >
      <Box sx={{ px: 2, py: 1 }}>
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
              step={0.05}
              valueLabelDisplay="auto"
              valueLabelFormat={(value) => `${Math.round(value * 100)}%`}
              size="small"
            />
          </Box>
        </Box>

        {/* Font Size */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="caption" gutterBottom>
            {t("player.settings.textSize")}
          </Typography>
          <Box sx={{ px: 1, mt: 1 }}>
            <Slider
              value={settings.fontSize}
              onChange={(_, value) => updateSetting("fontSize", value)}
              min={0.7}
              max={1.8}
              step={0.05}
              size="small"
            />
          </Box>
        </Box>

        {/* Message Gap */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="caption" gutterBottom>
            {t("page.rooms.room.chat.settings.messageGap")}
          </Typography>
          <Box sx={{ px: 1, mt: 1 }}>
            <Slider
              value={settings.messageGap}
              onChange={(_, value) => updateSetting("messageGap", value)}
              min={0}
              max={24}
              step={2}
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
