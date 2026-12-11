import { createContext, useContext } from "react";

export interface AudioTrack {
  id: number;
  name: string;
  language: string;
}

export interface VideoQuality {
  id: number;
  height: number;
  width: number;
  bitrate: number;
  name: string;
}

export interface SubtitleTrack {
  id: number;
  name: string;
  language: string;
}

export interface PlayerContextValue {
  showControls: boolean;
  playing: boolean;
  noVideo: boolean;

  // Audio tracks
  audioTracks: AudioTrack[];
  activeAudioTrack: number;
  setActiveAudioTrack: (id: number) => void;

  // Video quality
  videoQualities: VideoQuality[];
  activeVideoQuality: number;
  setActiveVideoQuality: (id: number) => void;

  // Subtitles
  subtitleTracks: SubtitleTrack[];
  activeSubtitleTrack: number;
  setActiveSubtitleTrack: (id: number) => void;
}

export const PlayerContext = createContext<PlayerContextValue | null>(null);

export const usePlayerContext = () => {
  const context = useContext(PlayerContext);
  if (!context) {
    throw new Error(
      "usePlayerContext must be used within a PlayerContextProvider",
    );
  }
  return context;
};
