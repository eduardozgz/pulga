import { List, ListItemButton, ListItemText, Radio } from "@mui/material";
import { useTranslation } from "react-i18next";

import { usePlayerContext } from "../player-context";

export function CaptionSettings() {
  const { t } = useTranslation();
  const { subtitleTracks, activeSubtitleTrack, setActiveSubtitleTrack } =
    usePlayerContext();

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
    <List sx={{ py: 1 }}>
      {/* Subtitle track selection */}
      {subtitleTracks.map((track) => (
        <ListItemButton
          key={track.id}
          onClick={() => setActiveSubtitleTrack(track.id)}
        >
          <ListItemText
            primary={track.name}
            secondary={track.language !== "none" ? track.language : undefined}
          />
          <Radio checked={activeSubtitleTrack === track.id} edge="end" />
        </ListItemButton>
      ))}
    </List>
  );
}
