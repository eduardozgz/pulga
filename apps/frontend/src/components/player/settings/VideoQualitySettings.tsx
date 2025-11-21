import { List, ListItemButton, ListItemText, Radio } from "@mui/material";
import { useTranslation } from "react-i18next";

import { usePlayerContext } from "../player-context";

export function VideoQualitySettings() {
  const { t } = useTranslation();
  const { videoQualities, activeVideoQuality, setActiveVideoQuality } =
    usePlayerContext();

  if (videoQualities.length === 0) {
    return (
      <List sx={{ py: 1 }}>
        <ListItemButton disabled>
          <ListItemText
            primary={t("player.settings.noQualityOptionsAvailable")}
          />
        </ListItemButton>
      </List>
    );
  }
  console.log(videoQualities);
  return (
    <List sx={{ py: 1 }}>
      {videoQualities.map((quality) => (
        <ListItemButton
          key={quality.id}
          onClick={() => setActiveVideoQuality(quality.id)}
        >
          <ListItemText
            primary={quality.name}
            secondary={
              quality.id === -1
                ? undefined
                : [
                    quality.bitrate > 0
                      ? `${Math.round(quality.bitrate / 1000 / 1000)} Mbps`
                      : undefined,
                    `${quality.width}x${quality.height}`,
                  ]
                    .filter(Boolean)
                    .join(", ")
            }
            slotProps={{
              secondary: {
                sx: { fontSize: "0.75rem", opacity: 0.7 },
              },
            }}
          />
          <Radio checked={activeVideoQuality === quality.id} edge="end" />
        </ListItemButton>
      ))}
    </List>
  );
}
