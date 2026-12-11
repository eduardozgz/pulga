import type { SettingsMenuItem } from "./settings";

export interface PlayerProps {
  src: string;
  /** The source is not known yet. The player shows a spinner and keeps its slots. */
  loading?: boolean;
  /** While loading, a text in place of the spinner, for a wait with no end in view */
  loadingMessage?: string;
  playing?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  timestamp?: number;
  /**
   * The position in seconds where the video must be now. While the video
   * plays, the player follows it.
   */
  syncPosition?: () => number;
  disablePlayingChange?: boolean;
  onTimestampChange?: (timestamp: number) => void;
  disableTimestampChange?: boolean;
  className?: string;
  onEnded?: () => void;
  onError?: (error: Error) => void;
  bottomRightActions?: React.ReactNode;
  topSlot?: React.ReactNode;
  bottomLeftSlot?: React.ReactNode;
  settingsMenuItems?: SettingsMenuItem[];
  /** Shown in place of the picture while the stream has no video */
  poster?: React.ReactNode;
}

export interface BufferedRange {
  start: number;
  end: number;
}
