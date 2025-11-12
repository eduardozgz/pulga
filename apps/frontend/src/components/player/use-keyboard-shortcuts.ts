import { useEffect } from "react";

import {
  calculateFrameTime,
  calculateSkipTime,
  calculateVolumeChange,
  isInputElement,
  toggleFullscreen,
} from "./utils";

export interface KeyboardShortcutsHandlers {
  onPlayingChange?: (playing: boolean) => void;
  onTimestampChange?: (timestamp: number) => void;
  onVolumeChange: (volume: number) => void;
  onMutedChange: (muted: boolean) => void;
}

export interface KeyboardShortcutsState {
  playing: boolean;
  volume: number;
  muted: boolean;
}

export function useKeyboardShortcuts(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  containerRef: React.RefObject<HTMLDivElement | null>,
  frameRateRef: React.RefObject<number>,
  state: KeyboardShortcutsState,
  handlers: KeyboardShortcutsHandlers,
): void {
  const { playing, volume, muted } = state;
  const { onPlayingChange, onTimestampChange, onVolumeChange, onMutedChange } =
    handlers;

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
        case " ":
          event.preventDefault();
          if (onPlayingChange) {
            onPlayingChange(!playing);
          }
          break;

        case "ArrowLeft":
          event.preventDefault();
          {
            const newTime = calculateSkipTime(currentTime, -5, duration);
            video.currentTime = newTime;
            if (onTimestampChange) {
              onTimestampChange(newTime);
            }
          }
          break;

        case "ArrowRight":
          event.preventDefault();
          {
            const newTime = calculateSkipTime(currentTime, 5, duration);
            video.currentTime = newTime;
            if (onTimestampChange) {
              onTimestampChange(newTime);
            }
          }
          break;

        case "ArrowUp":
          event.preventDefault();
          {
            const newVolume = calculateVolumeChange(volume, 0.1);
            onVolumeChange(newVolume);
            onMutedChange(false);
            video.volume = newVolume;
            video.muted = false;
          }
          break;

        case "ArrowDown":
          event.preventDefault();
          {
            const newVolume = calculateVolumeChange(volume, -0.1);
            onVolumeChange(newVolume);
            if (newVolume === 0) {
              onMutedChange(true);
              video.muted = true;
            }
            video.volume = newVolume;
          }
          break;

        case "m":
        case "M":
          event.preventDefault();
          {
            const newMuted = !muted;
            onMutedChange(newMuted);
            video.muted = newMuted;
          }
          break;

        case "f":
        case "F":
          event.preventDefault();
          void toggleFullscreen(containerRef.current);
          break;

        case ",":
          event.preventDefault();
          {
            const newTime = calculateFrameTime(
              currentTime,
              frameRateRef.current,
              "backward",
              duration,
            );
            video.currentTime = newTime;
            if (onTimestampChange) {
              onTimestampChange(newTime);
            }
          }
          break;

        case ".":
          event.preventDefault();
          {
            const newTime = calculateFrameTime(
              currentTime,
              frameRateRef.current,
              "forward",
              duration,
            );
            video.currentTime = newTime;
            if (onTimestampChange) {
              onTimestampChange(newTime);
            }
          }
          break;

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
    onPlayingChange,
    onTimestampChange,
    onVolumeChange,
    onMutedChange,
  ]);
}
