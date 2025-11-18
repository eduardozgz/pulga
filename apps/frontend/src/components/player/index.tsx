import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FullscreenExit as FullscreenExitIcon,
  Fullscreen as FullscreenIcon,
  Pause as PauseIcon,
  PlayArrow as PlayArrowIcon,
  VolumeOff as VolumeOffIcon,
  VolumeUp as VolumeUpIcon,
} from "@mui/icons-material";
import {
  Box,
  Fade,
  IconButton,
  Slider,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import { useEventListener } from "usehooks-ts";

import type { BufferedRange, PlayerProps } from "./types";
import { HLSVideo } from "../hls-video";
import { PlayerContext } from "./player-context";
import { useFrameRateDetection } from "./use-framerate-detection";
import { useKeyboardShortcuts } from "./use-keyboard-shortcuts";
import { formatTime, getBufferedRanges, toggleFullscreen } from "./utils";

export default function Player({
  src,
  playing = false,
  timestamp = 0,
  disablePlayingChange = false,
  disableTimestampChange = false,
  onPlayingChange,
  onTimestampChange,
  className,
  onEnded,
  onError,
  bottomRightActions,
  topSlot,
  bottomLeftSlot,
}: PlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const documentRef = useRef<Document>(document);
  const { t } = useTranslation();
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [bufferedRanges, setBufferedRanges] = useState<BufferedRange[]>([]);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isSeeking, setIsSeeking] = useState(false);
  const frameRateRef = useFrameRateDetection(videoRef);

  const hideControlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Setup keyboard shortcuts
  useKeyboardShortcuts(
    videoRef,
    containerRef,
    frameRateRef,
    { playing, volume, muted },
    {
      onPlayingChange: disablePlayingChange ? undefined : onPlayingChange,
      onTimestampChange: disableTimestampChange ? undefined : onTimestampChange,
      onVolumeChange: setVolume,
      onMutedChange: setMuted,
    },
    {
      canChangeTimestamp: !disableTimestampChange,
      canChangePlaying: !disablePlayingChange,
    },
  );

  // Sync volume and muted state with video element
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.volume = volume;
    video.muted = muted;
  }, [volume, muted]);

  // Show controls and reset hide timeout
  const handleMouseMove = useCallback(() => {
    setShowControls(true);

    clearTimeout(hideControlsTimeoutRef.current ?? undefined);

    if (playing) {
      hideControlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
      }, 3000);
    }
  }, [playing]);

  // Handle timestamp changes from props
  useEffect(() => {
    const video = videoRef.current;
    if (!video || isSeeking) return;

    video.currentTime = timestamp;
  }, [timestamp, isSeeking]);

  // Handle playback state changes
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const playOrPause = async () => {
      try {
        if (playing) {
          await video.play();
        } else {
          video.pause();
        }
      } catch (error) {
        console.error("Playback state change error:", error);

        // If autoplay was blocked, try again with muted audio
        if (
          playing &&
          error instanceof DOMException &&
          error.name === "NotAllowedError"
        ) {
          console.log("Autoplay blocked, retrying with muted audio");
          video.muted = true;
          setMuted(true);
          try {
            await video.play();
            console.log("Autoplay succeeded with muted audio");
            // Video is now playing muted, no need to call onPlayingChange
            // as the parent already thinks it's playing
          } catch (retryError) {
            console.error("Failed to play even with muted audio:", retryError);
            // Autoplay failed completely, notify parent to update state
            onPlayingChange?.(false);
            if (onError && retryError instanceof Error) {
              onError(retryError);
            }
          }
        } else if (onError && error instanceof Error) {
          // For other types of errors during play attempt, also notify parent
          if (playing) {
            onPlayingChange?.(false);
          }
          onError(error);
        }
      }
    };

    void playOrPause();
  }, [playing, onPlayingChange, onError]);

  // Update current time for display only (not for syncing)
  useEventListener(
    "timeupdate",
    () => setCurrentTime(videoRef.current?.currentTime ?? 0),
    videoRef,
  );

  // Duration handler
  useEventListener(
    "loadedmetadata",
    () => {
      if (!videoRef.current) return;
      setDuration(videoRef.current.duration);
    },
    videoRef,
  );

  // Buffered progress handler
  const updateBufferedRanges = useCallback(() => {
    if (!videoRef.current) return;
    setBufferedRanges(getBufferedRanges(videoRef.current));
  }, []);
  useEventListener("loadedmetadata", updateBufferedRanges, videoRef);
  useEventListener("progress", updateBufferedRanges, videoRef);

  // Ended handler
  useEventListener(
    "ended",
    () => {
      if (!videoRef.current || !onEnded) return;
      onEnded();
    },
    videoRef,
  );

  // Play/pause handler
  useEventListener("play", () => onPlayingChange?.(true), videoRef);
  useEventListener("pause", () => onPlayingChange?.(false), videoRef);

  // Fullscreen change handlers (standard and webkit for iOS)
  useEventListener(
    "fullscreenchange",
    () => setIsFullscreen(!!document.fullscreenElement),
    documentRef,
  );
  useEventListener(
    "webkitfullscreenchange",
    () =>
      setIsFullscreen(
        !!document.webkitFullscreenElement ||
          !!document.webkitCurrentFullScreenElement,
      ),
    documentRef,
  );

  // iOS webkit video fullscreen events
  useEventListener(
    "webkitbeginfullscreen",
    () => setIsFullscreen(true),
    videoRef,
  );
  useEventListener(
    "webkitendfullscreen",
    () => setIsFullscreen(false),
    videoRef,
  );

  // Toggle play/pause
  const togglePlayPause = useCallback(() => {
    if (onPlayingChange) {
      onPlayingChange(!playing);
    }
  }, [playing, onPlayingChange]);

  // Handle seek - update local state while dragging
  const handleSeek = useCallback((_event: Event, value: number | number[]) => {
    const newTime = value as number;
    setCurrentTime(newTime);
    setIsSeeking(true);

    if (videoRef.current) {
      videoRef.current.currentTime = newTime;
    }
  }, []);

  // Only emit timestamp change when seeking is complete (user releases slider)
  const handleSeekCommitted = useCallback(() => {
    setIsSeeking(false);

    if (onTimestampChange && videoRef.current) {
      onTimestampChange(videoRef.current.currentTime);
    }
  }, [onTimestampChange]);

  // Handle volume
  const handleVolumeChange = useCallback(
    (_event: Event, value: number | number[]) => {
      const newVolume = value as number;
      setVolume(newVolume);
      setMuted(newVolume === 0);

      if (videoRef.current) {
        videoRef.current.volume = newVolume;
        videoRef.current.muted = newVolume === 0;
      }
    },
    [],
  );

  // Toggle mute
  const toggleMute = useCallback(() => {
    setMuted(!muted);

    if (videoRef.current) {
      videoRef.current.muted = !muted;
    }
  }, [muted]);

  // Toggle fullscreen
  const handleToggleFullscreen = useCallback(() => {
    void toggleFullscreen(containerRef.current, videoRef.current);
  }, []);

  const playerContextValue = useMemo(
    () => ({ showControls, playing }),
    [showControls, playing],
  );

  return (
    <PlayerContext.Provider value={playerContextValue}>
      <Box
        component="figure"
        ref={containerRef}
        className={className}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => playing && setShowControls(false)}
        sx={{
          margin: 0,
          position: "relative",
          backgroundColor: "#000",
          "& svg": {
            filter: "drop-shadow(0 0px 4px rgba(0, 0, 0, 0.4))",
          },
          "& *": {
            color: "white",
            textShadow: "0 0px 4px rgba(0, 0, 0, 0.8)",
          },
        }}
      >
        <HLSVideo
          ref={videoRef}
          src={src}
          onHlsError={onError}
          onClick={togglePlayPause}
          muted={muted}
          disablePictureInPicture={disablePlayingChange}
          style={{
            width: "100%",
            height: "100%",
            display: "block",
          }}
        />

        {/* Top Slot */}
        {topSlot && (
          <Fade in={showControls || !playing}>
            <Box
              sx={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
              }}
            >
              {topSlot}
            </Box>
          </Fade>
        )}

        {/* Bottom Left Slot */}
        {bottomLeftSlot && (
          <Box
            sx={{
              position: "absolute",
              bottom: 100,
              left: 16,
              zIndex: 10,
            }}
          >
            {bottomLeftSlot}
          </Box>
        )}

        {/* Controls Overlay */}
        <Fade in={showControls || !playing}>
          <Box
            sx={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              background:
                "linear-gradient(to top, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.2) 50%, transparent 100%)",
              padding: 2,
              paddingTop: 6,
              zIndex: 5,
            }}
          >
            {/* Progress Bar with Buffer Indicator */}
            <Box sx={{ position: "relative", marginBottom: 1 }}>
              {/* Buffered Ranges Background */}
              <Box
                sx={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top: "50%",
                  transform: "translateY(-50%)",
                  height: 4,
                  pointerEvents: "none",
                }}
              >
                {bufferedRanges.map((range, index) => (
                  <Box
                    key={index}
                    sx={{
                      position: "absolute",
                      left: `${(range.start / (duration || 1)) * 100}%`,
                      width: `${((range.end - range.start) / (duration || 1)) * 100}%`,
                      height: "100%",
                      backgroundColor: "rgba(255, 255, 255, 0.3)",
                      borderRadius: 1,
                    }}
                  />
                ))}
              </Box>

              {/* Progress Slider */}
              <Slider
                value={currentTime}
                min={0}
                max={duration || 100}
                onChange={handleSeek}
                onChangeCommitted={handleSeekCommitted}
                disabled={disableTimestampChange}
                sx={{
                  padding: "4px 0",
                  color: "white",
                  "& .MuiSlider-thumb": {
                    width: 12,
                    height: 12,
                    transition: "0.2s",
                    boxShadow: "0 0px 2px rgba(0, 0, 0, 0.6)",
                    ...(disableTimestampChange && {
                      display: "none",
                    }),

                    "&:hover, &.Mui-focusVisible, &.Mui-active": {
                      boxShadow: "0 0px 4px rgba(0, 0, 0, 0.7)",
                    },
                  },
                  "& .MuiSlider-rail": {
                    opacity: 0.3,
                    boxShadow: "0 0px 3px rgba(0, 0, 0, 0.4)",
                  },
                  "& .MuiSlider-track": {
                    border: "none",
                    boxShadow: "0 0px 19px rgba(0, 0, 0, 0.5)",
                  },
                }}
              />
            </Box>

            {/* Control Buttons */}
            <Stack direction="row" alignItems="center" spacing={1}>
              {/* Play/Pause */}
              {!disablePlayingChange && (
                <Tooltip
                  title={
                    playing
                      ? t("player.controls.pause")
                      : t("player.controls.play")
                  }
                  slotProps={{
                    popper: {
                      container: () => containerRef.current ?? document.body,
                    },
                  }}
                >
                  <IconButton onClick={togglePlayPause}>
                    {playing ? <PauseIcon /> : <PlayArrowIcon />}
                  </IconButton>
                </Tooltip>
              )}

              {/* Volume */}
              <Tooltip
                title={
                  muted
                    ? t("player.controls.unmute")
                    : t("player.controls.mute")
                }
                slotProps={{
                  popper: {
                    container: () => containerRef.current ?? document.body,
                  },
                }}
              >
                <IconButton onClick={toggleMute}>
                  {muted || volume === 0 ? <VolumeOffIcon /> : <VolumeUpIcon />}
                </IconButton>
              </Tooltip>

              <Slider
                value={muted ? 0 : volume}
                min={0}
                max={1}
                step={0.01}
                onChange={handleVolumeChange}
                sx={{
                  width: 80,
                  color: "white",
                  "& .MuiSlider-thumb": {
                    width: 10,
                    height: 10,
                    transition: "0.2s",
                    boxShadow: "0 0px 2px rgba(0, 0, 0, 0.6)",

                    "&:hover, &.Mui-focusVisible, &.Mui-active": {
                      boxShadow: "0 0px 4px rgba(0, 0, 0, 0.7)",
                    },
                  },
                  "& .MuiSlider-rail": {
                    opacity: 0.3,
                    boxShadow: "0 0px 3px rgba(0, 0, 0, 0.4)",
                  },
                  "& .MuiSlider-track": {
                    border: "none",
                    boxShadow: "0 0px 19px rgba(0, 0, 0, 0.5)",
                  },
                }}
              />

              {/* Time Display */}
              <Typography
                variant="body2"
                sx={{
                  color: "white",
                  minWidth: 100,
                  pl: 2,
                  textShadow: "0 0px 4px rgba(0, 0, 0, 0.8)",
                }}
              >
                {formatTime(currentTime)} / {formatTime(duration)}
              </Typography>

              {/* Spacer */}
              <Box sx={{ flexGrow: 1 }} />

              {/* Bottom Right Actions Slot */}
              {bottomRightActions}

              {/* Fullscreen */}
              <Tooltip
                title={
                  isFullscreen
                    ? t("player.controls.exitFullscreen")
                    : t("player.controls.enterFullscreen")
                }
                slotProps={{
                  popper: {
                    container: () => containerRef.current ?? document.body,
                  },
                }}
              >
                <IconButton onClick={handleToggleFullscreen}>
                  {isFullscreen ? <FullscreenExitIcon /> : <FullscreenIcon />}
                </IconButton>
              </Tooltip>
            </Stack>
          </Box>
        </Fade>
      </Box>
    </PlayerContext.Provider>
  );
}

export type { PlayerProps };
