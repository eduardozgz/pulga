import { useEffect, useRef } from "react";

// TODO fix, not reliable when seeking

/**
 * Hook to detect video framerate using requestVideoFrameCallback API
 * Falls back to 30fps if the API is not supported
 */
export function useFrameRateDetection(
  videoRef: React.RefObject<HTMLVideoElement | null>,
): React.RefObject<number> {
  const frameRateRef = useRef<number>(30);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (!("requestVideoFrameCallback" in video)) {
      console.warn(
        "requestVideoFrameCallback not supported, using default 30fps",
      );
      return;
    }

    let frameCount = 0;
    let lastTime = 0;
    let callbackId: number | undefined;

    const frameCallback = (now: number) => {
      if (frameCount === 0) {
        lastTime = now;
      } else if (frameCount === 30) {
        // Calculate FPS over 30 frames for accuracy
        const elapsed = (now - lastTime) / 1000; // Convert to seconds
        const fps = 30 / elapsed;
        frameRateRef.current = fps;
        console.log(`Detected video framerate: ${fps.toFixed(2)} fps`);
        return; // Stop after calculating
      }

      frameCount++;
      callbackId = video.requestVideoFrameCallback(frameCallback);
    };

    // Start measuring when video starts playing
    const startMeasuring = () => {
      if (video.paused) return;
      frameCount = 0;
      callbackId = video.requestVideoFrameCallback(frameCallback);
    };

    video.addEventListener("playing", startMeasuring);
    if (!video.paused) {
      startMeasuring();
    }

    return () => {
      video.removeEventListener("playing", startMeasuring);
      if (callbackId) {
        video.cancelVideoFrameCallback(callbackId);
      }
    };
  }, [videoRef]);

  return frameRateRef;
}
