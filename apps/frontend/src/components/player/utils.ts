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
 * Toggle fullscreen on an element
 */
export async function toggleFullscreen(
  element: HTMLElement | null,
): Promise<void> {
  if (!element) return;

  try {
    if (!document.fullscreenElement) {
      await element.requestFullscreen();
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
