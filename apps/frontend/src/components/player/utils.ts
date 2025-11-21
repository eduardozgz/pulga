/**
 * Format seconds into HH:MM:SS or MM:SS format
 */
export function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);

  if (h > 0) {
    return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/**
 * Clamp a value between min and max
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Calculate new timestamp for skipping forward/backward
 */
export function calculateSkipTime(
  currentTime: number,
  skipAmount: number,
  duration: number,
): number {
  return clamp(currentTime + skipAmount, 0, duration);
}

/**
 * Calculate new timestamp for frame stepping
 */
export function calculateFrameTime(
  currentTime: number,
  frameRate: number,
  direction: "forward" | "backward",
  duration: number,
): number {
  const frameDuration = 1 / frameRate;
  const offset = direction === "forward" ? frameDuration : -frameDuration;
  return clamp(currentTime + offset, 0, duration);
}

/**
 * Calculate new volume with a delta
 */
export function calculateVolumeChange(
  currentVolume: number,
  delta: number,
): number {
  return clamp(currentVolume + delta, 0, 1);
}

/**
 * Check if an event target is an input element
 */
export function isInputElement(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
  );
}

/**
 * Toggle fullscreen on a container or video element
 * On iPhone: Uses webkit video fullscreen (native player)
 * On other browsers: Uses standard Fullscreen API on the container
 */
export async function toggleFullscreen(
  containerElement: HTMLElement | null,
  videoElement?: HTMLVideoElement | null,
): Promise<void> {
  if (!containerElement || !videoElement) return;

  try {
    // Check if we're currently in fullscreen
    const isCurrentlyFullscreen =
      document.fullscreenElement ??
      document.webkitFullscreenElement ??
      document.webkitCurrentFullScreenElement;

    const enterFullscreenFn = () =>
      containerElement.requestFullscreen?.() ??
      videoElement.webkitEnterFullscreen?.();

    if (!isCurrentlyFullscreen) {
      await enterFullscreenFn();
    } else {
      await document.exitFullscreen();
    }
  } catch (error) {
    console.error("Fullscreen error:", error);
  }
}

/**
 * Extract buffered ranges from a video element
 */
export function getBufferedRanges(
  video: HTMLVideoElement,
): { start: number; end: number }[] {
  const ranges: { start: number; end: number }[] = [];
  const buffered = video.buffered;

  for (let i = 0; i < buffered.length; i++) {
    ranges.push({
      start: buffered.start(i),
      end: buffered.end(i),
    });
  }

  return ranges;
}

export function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
