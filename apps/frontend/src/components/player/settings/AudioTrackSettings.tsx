import { List, ListItemButton, ListItemText, Radio } from "@mui/material";
import { useTranslation } from "react-i18next";

import { useTranslatedTrackLanguage } from "../hooks/use-translated-track-language";
import { usePlayerContext } from "../player-context";

export function AudioTrackSettings() {
  const { t } = useTranslation();
  const { audioTracks, activeAudioTrack, setActiveAudioTrack } =
    usePlayerContext();
  const getTranslatedTrackLanguage = useTranslatedTrackLanguage();

  if (audioTracks.length === 0) {
    return (
      <List sx={{ py: 1 }}>
        <ListItemButton disabled>
          <ListItemText primary={t("player.settings.noAudioTracksAvailable")} />
        </ListItemButton>
      </List>
    );
  }

  return (
    <List sx={{ py: 1 }}>
      {audioTracks.map((track) => (
        <ListItemButton
          key={track.id}
          onClick={() => setActiveAudioTrack(track.id)}
        >
          <ListItemText
            primary={getTranslatedTrackLanguage(track.language)}
            secondary={track.name}
          />
          <Radio checked={activeAudioTrack === track.id} edge="end" />
        </ListItemButton>
      ))}
    </List>
  );
}
