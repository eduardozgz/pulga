import type Hls from "hls.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FullscreenExit as FullscreenExitIcon,
  Fullscreen as FullscreenIcon,
  Pause as PauseIcon,
  PlayArrow as PlayArrowIcon,
  Settings as SettingsIcon,
  Subtitles as SubtitlesIcon,
  SubtitlesOff as SubtitlesOffIcon,
  VolumeOff as VolumeOffIcon,
  VolumeUp as VolumeUpIcon,
} from "@mui/icons-material";
import {
  Box,
  CircularProgress,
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
import { useFrameRateDetection } from "./hooks/use-framerate-detection";
import { useHLSTracks } from "./hooks/use-hls-tracks";
import { useKeyboardShortcuts } from "./hooks/use-keyboard-shortcuts";
import { PlayerContext } from "./player-context";
import { PlayerSettings } from "./settings/index";
import { SubtitleDisplay } from "./subtitle-display";
import { SubtitleSettingsProvider } from "./subtitle-settings-provider";
import { formatTime, getBufferedRanges, toggleFullscreen } from "./utils";

export type { SettingsMenuItem } from "./settings/index";
export { SettingsHeader } from "./settings/SettingsHeader";

// Seconds of drift from syncPosition. Above a seek threshold the video jumps
// (a start uses the lower one). Above the rate threshold it changes its speed.
const SYNC_INTERVAL_MS = 1000;
const SYNC_START_SEEK_THRESHOLD = 0.1;
const SYNC_SEEK_THRESHOLD = 0.5;
const SYNC_RATE_THRESHOLD = 0.05;
const SYNC_RATE_CHANGE = 0.05;

export default function Player({
  src,
  loading = false,
  loadingMessage,
  playing = false,
  timestamp = 0,
  syncPosition,
  disablePlayingChange = false,
  disableTimestampChange = false,
  onPlayingChange: onPlayingChangeProp,
  onTimestampChange,
  className,
  onEnded,
  onError,
  bottomRightActions,
  topSlot,
  bottomLeftSlot,
  settingsMenuItems,
  poster,
}: PlayerProps) {
  // Without a source the video cannot play. Do not report that as a pause.
  const onPlayingChange = loading ? undefined : onPlayingChangeProp;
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
  const [noVideo, setNoVideo] = useState(false);
  const [settingsAnchorEl, setSettingsAnchorEl] =
    useState<HTMLButtonElement | null>(null);
  const frameRateRef = useFrameRateDetection(videoRef);
  const hlsRef = useRef<Hls | null>(null);

  // HLS tracks management
  const {
    audioTracks,
    activeAudioTrack,
    videoQualities,
    activeVideoQuality,
    subtitleTracks,
    activeSubtitleTrack,
    setActiveAudioTrack: handleSetActiveAudioTrack,
    setActiveVideoQuality: handleSetActiveVideoQuality,
    setActiveSubtitleTrack: handleSetActiveSubtitleTrack,
    toggleSubtitles: handleToggleSubtitles,
    setupTracks,
    clearTracks,
  } = useHLSTracks(hlsRef, src);

  const hideControlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Setup keyboard shortcuts
  useKeyboardShortcuts(
    videoRef,
    containerRef,
    frameRateRef,
    { playing, volume, muted, subtitles: activeSubtitleTrack !== -1 },
    {
      onPlayingChange: disablePlayingChange ? undefined : onPlayingChange,
      onTimestampChange: disableTimestampChange ? undefined : onTimestampChange,
      onVolumeChange: setVolume,
      onMutedChange: setMuted,
      onSubtitlesChange: handleToggleSubtitles,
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

  const startSyncPendingRef = useRef(true);

  // Handle timestamp changes from props
  useEffect(() => {
    const video = videoRef.current;
    if (!video || isSeeking) return;

    video.currentTime = timestamp;
    startSyncPendingRef.current = true;
  }, [timestamp, isSeeking, loading]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !syncPosition || loading || isSeeking) return;

    const sync = () => {
      if (
        video.paused ||
        video.seeking ||
        video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA
      ) {
        return;
      }

      const target = Math.max(0, syncPosition());
      const drift = video.currentTime - target;
      const seekThreshold = startSyncPendingRef.current
        ? SYNC_START_SEEK_THRESHOLD
        : SYNC_SEEK_THRESHOLD;
      startSyncPendingRef.current = false;

      let rate = 1;
      if (Math.abs(drift) > seekThreshold) {
        video.currentTime = target;
      } else if (Math.abs(drift) > SYNC_RATE_THRESHOLD) {
        rate = drift > 0 ? 1 - SYNC_RATE_CHANGE : 1 + SYNC_RATE_CHANGE;
      }
      if (video.playbackRate !== rate) {
        video.playbackRate = rate;
      }
    };

    video.addEventListener("playing", sync);
    const interval = setInterval(sync, SYNC_INTERVAL_MS);

    return () => {
      video.removeEventListener("playing", sync);
      clearInterval(interval);
    };
  }, [syncPosition, loading, isSeeking]);

  // Handle playback state changes
  useEffect(() => {
    const video = videoRef.current;
    if (!video || loading) return;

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
    // A new source starts in the paused state, so run this again for it.
  }, [playing, onPlayingChange, onError, loading, src]);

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

  // A stream without video has a picture of no size
  const updateNoVideo = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    setNoVideo(
      video.readyState >= HTMLMediaElement.HAVE_METADATA &&
        video.videoWidth === 0,
    );
  }, []);
  useEventListener("loadedmetadata", updateNoVideo, videoRef);
  useEventListener("resize", updateNoVideo, videoRef);
  useEventListener("emptied", updateNoVideo, videoRef);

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
  useEventListener(
    "pause",
    () => {
      // The pause that comes with "ended" would pause a room for the others
      // a moment before their own end
      if (videoRef.current?.ended) return;
      onPlayingChange?.(false);
    },
    videoRef,
  );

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

  // Callback to receive HLS instance from HLSVideo
  const handleHlsInstance = useCallback(
    (hls: Hls | null) => {
      hlsRef.current = hls;

      if (hls) {
        // Setup all track handlers when HLS is ready
        setupTracks(hls);
      } else {
        // Clear tracks when HLS is destroyed
        clearTracks();
      }
    },
    [setupTracks, clearTracks],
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

  // Settings popover handlers
  const handleSettingsClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      setSettingsAnchorEl(event.currentTarget);
    },
    [],
  );

  const handleSettingsClose = useCallback(() => {
    setSettingsAnchorEl(null);
  }, []);

  const settingsOpen = Boolean(settingsAnchorEl);

  const playerContextValue = useMemo(
    () => ({
      showControls,
      playing,
      noVideo,
      audioTracks,
      activeAudioTrack,
      setActiveAudioTrack: handleSetActiveAudioTrack,
      videoQualities,
      activeVideoQuality,
      setActiveVideoQuality: handleSetActiveVideoQuality,
      subtitleTracks,
      activeSubtitleTrack,
      setActiveSubtitleTrack: handleSetActiveSubtitleTrack,
    }),
    [
      showControls,
      playing,
      noVideo,
      audioTracks,
      activeAudioTrack,
      handleSetActiveAudioTrack,
      videoQualities,
      activeVideoQuality,
      handleSetActiveVideoQuality,
      subtitleTracks,
      activeSubtitleTrack,
      handleSetActiveSubtitleTrack,
    ],
  );

  return (
    <SubtitleSettingsProvider>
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
            onHlsInstance={handleHlsInstance}
            onClick={togglePlayPause}
            muted={muted}
            disablePictureInPicture={disablePlayingChange}
            style={{
              width: "100%",
              height: "100%",
              display: "block",
            }}
          />

          {noVideo && poster && (
            <Box className="pointer-events-none absolute inset-0 flex items-center justify-center">
              {poster}
            </Box>
          )}

          {loading && (
            <Box className="pointer-events-none absolute inset-0 flex items-center justify-center p-10">
              {loadingMessage ? (
                <Typography className="text-center" variant="h6">
                  {loadingMessage}
                </Typography>
              ) : (
                <CircularProgress size={60} />
              )}
            </Box>
          )}

          {/* Custom Subtitle Display */}
          <SubtitleDisplay
            videoRef={videoRef}
            hlsRef={hlsRef}
            src={src}
            activeTrack={activeSubtitleTrack}
            visible={activeSubtitleTrack !== -1}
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
                    {muted || volume === 0 ? (
                      <VolumeOffIcon />
                    ) : (
                      <VolumeUpIcon />
                    )}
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

                {/* Subtitles Toggle - only show if subtitles are available */}
                {subtitleTracks.length > 1 && (
                  <Tooltip
                    title={
                      activeSubtitleTrack === -1
                        ? t("player.controls.enableSubtitles")
                        : t("player.controls.disableSubtitles")
                    }
                    slotProps={{
                      popper: {
                        container: () => containerRef.current ?? document.body,
                      },
                    }}
                  >
                    <IconButton onClick={handleToggleSubtitles}>
                      {activeSubtitleTrack === -1 ? (
                        <SubtitlesOffIcon />
                      ) : (
                        <SubtitlesIcon />
                      )}
                    </IconButton>
                  </Tooltip>
                )}

                {/* Settings */}
                <Tooltip
                  title={t("player.controls.settings")}
                  slotProps={{
                    popper: {
                      container: () => containerRef.current ?? document.body,
                    },
                  }}
                >
                  <IconButton onClick={handleSettingsClick}>
                    <SettingsIcon />
                  </IconButton>
                </Tooltip>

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

          {/* Settings Popover */}
          <PlayerSettings
            open={settingsOpen}
            anchorEl={settingsAnchorEl}
            onClose={handleSettingsClose}
            containerRef={containerRef}
            menuItems={settingsMenuItems}
          />
        </Box>
      </PlayerContext.Provider>
    </SubtitleSettingsProvider>
  );
}

export type { PlayerProps };
