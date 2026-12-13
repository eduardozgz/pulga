import { useEffect } from "react";

import {
  calculateFrameTime,
  calculateSkipTime,
  calculateVolumeChange,
  isInputElement,
  toggleFullscreen,
} from "../utils";

export interface KeyboardShortcutsHandlers {
  onPlayingChange?: (playing: boolean) => void;
  onTimestampChange?: (timestamp: number) => void;
  onVolumeChange: (volume: number) => void;
  onMutedChange: (muted: boolean) => void;
  onSubtitlesChange?: (subtitles: boolean) => void;
}

export interface KeyboardShortcutsState {
  playing: boolean;
  volume: number;
  muted: boolean;
  subtitles: boolean;
}

export interface KeyboardShortcutsPermissions {
  canChangeTimestamp: boolean;
  canChangePlaying: boolean;
}

export function useKeyboardShortcuts(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  containerRef: React.RefObject<HTMLDivElement | null>,
  frameRateRef: React.RefObject<number>,
  state: KeyboardShortcutsState,
  handlers: KeyboardShortcutsHandlers,
  permissions: KeyboardShortcutsPermissions = {
    canChangeTimestamp: true,
    canChangePlaying: true,
  },
): void {
  const { playing, volume, muted, subtitles } = state;
  const { canChangeTimestamp, canChangePlaying } = permissions;
  const {
    onPlayingChange,
    onTimestampChange,
    onVolumeChange,
    onMutedChange,
    onSubtitlesChange,
  } = handlers;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      // Ignore if user is typing in an input field
      if (isInputElement(event.target)) {
        return;
      }

      const duration = video.duration;
      const currentTime = video.currentTime;

      switch (event.key) {
        case " ": {
          if (onPlayingChange && canChangePlaying) {
            event.preventDefault();
            onPlayingChange(!playing);
          }
          break;
        }

        case "ArrowLeft": {
          if (onTimestampChange && canChangeTimestamp) {
            event.preventDefault();
            const newTime = calculateSkipTime(currentTime, -5, duration);
            video.currentTime = newTime;
            onTimestampChange(newTime);
          }
          break;
        }

        case "ArrowRight": {
          if (onTimestampChange && canChangeTimestamp) {
            event.preventDefault();
            const newTime = calculateSkipTime(currentTime, 5, duration);
            video.currentTime = newTime;
            onTimestampChange(newTime);
          }
          break;
        }

        case "ArrowUp": {
          event.preventDefault();
          const newVolume = calculateVolumeChange(volume, 0.1);
          onVolumeChange(newVolume);
          onMutedChange(false);
          video.volume = newVolume;
          video.muted = false;
          break;
        }

        case "ArrowDown": {
          event.preventDefault();
          const newVolume = calculateVolumeChange(volume, -0.1);
          onVolumeChange(newVolume);
          if (newVolume === 0) {
            onMutedChange(true);
            video.muted = true;
          }
          video.volume = newVolume;
          break;
        }

        case "m":
        case "M": {
          event.preventDefault();
          const newMuted = !muted;
          onMutedChange(newMuted);
          video.muted = newMuted;
          break;
        }

        case "f":
        case "F": {
          event.preventDefault();
          void toggleFullscreen(containerRef.current, video);
          break;
        }

        case ",": {
          if (onTimestampChange && canChangeTimestamp) {
            event.preventDefault();
            const newTime = calculateFrameTime(
              currentTime,
              frameRateRef.current,
              "backward",
              duration,
            );
            video.currentTime = newTime;
            onTimestampChange(newTime);
          }
          break;
        }

        case ".": {
          if (onTimestampChange && canChangeTimestamp) {
            event.preventDefault();
            const newTime = calculateFrameTime(
              currentTime,
              frameRateRef.current,
              "forward",
              duration,
            );
            video.currentTime = newTime;
            onTimestampChange(newTime);
          }
          break;
        }

        case "c": {
          if (onSubtitlesChange) {
            event.preventDefault();
            onSubtitlesChange(!subtitles);
          }
          break;
        }

        default:
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    videoRef,
    containerRef,
    frameRateRef,
    playing,
    volume,
    muted,
    subtitles,
    onPlayingChange,
    onTimestampChange,
    onSubtitlesChange,
    onVolumeChange,
    onMutedChange,
    canChangeTimestamp,
    canChangePlaying,
  ]);
}
