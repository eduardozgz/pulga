import { createContext, useContext } from "react";

export const PlayerContext = createContext<{
  showControls: boolean;
  playing: boolean;
}>({
  showControls: false,
  playing: false,
});

export const usePlayerContext = () => useContext(PlayerContext);
