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
}

export interface BufferedRange {
  start: number;
  end: number;
}
