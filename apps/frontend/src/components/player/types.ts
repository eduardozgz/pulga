import type { SettingsMenuItem } from "./settings";

export interface PlayerProps {
  src: string;
  playing?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  timestamp?: number;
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
}

export interface BufferedRange {
  start: number;
  end: number;
}
