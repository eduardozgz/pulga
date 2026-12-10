import type { Events } from "hls.js";
import { useEffect, useMemo, useState } from "react";
import { Box, Typography } from "@mui/material";
import Hls from "hls.js";
import { useTranslation } from "react-i18next";

import { useSubtitleSettings } from "./subtitle-settings-context";
import { hexToRgba } from "./utils";

interface SubtitleDisplayProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  hlsRef: React.RefObject<Hls | null>;
  /** The source of the video. A new source has a new HLS instance. */
  src: string;
  /** Index of the active subtitle track of HLS, or -1 */
  activeTrack: number;
  visible: boolean;
}

export function SubtitleDisplay({
  videoRef,
  hlsRef,
  src,
  activeTrack,
  visible,
}: SubtitleDisplayProps) {
  const { t } = useTranslation();
  const { settings, showPreview } = useSubtitleSettings();
  const [activeCues, setActiveCues] = useState<string[]>([]);
  // The cues of each subtitle track, for one source
  const [cues, setCues] = useState<{
    src: string;
    byTrack: Record<number, VTTCue[]>;
  }>({ src, byTrack: {} });

  // Listen to HLS.js subtitle events to collect all cues
  useEffect(() => {
    const hls = hlsRef.current;
    if (!hls) return;

    // HLS loads each subtitle track one time only. Keep the cues of every
    // track, to show the correct ones when the user selects a track again.
    const handleCuesParsed = (
      _event: Events.CUES_PARSED,
      data: { track: string; cues: VTTCue[] },
    ) => {
      // HLS names the cues of the default track "default", and the others
      // "subtitles" plus the index of the track.
      const index =
        data.track === "default"
          ? hls.subtitleTracks.findIndex((t) => t.default)
          : Number(data.track.replace("subtitles", ""));

      setCues((prev) => {
        // A new source starts with no cues
        const byTrack = prev.src === src ? prev.byTrack : {};
        const known = byTrack[index] ?? [];
        const keys = new Set(
          known.map((c) => `${c.startTime}-${c.endTime}-${c.text}`),
        );
        const fresh = data.cues.filter(
          (c) => !keys.has(`${c.startTime}-${c.endTime}-${c.text}`),
        );
        return { src, byTrack: { ...byTrack, [index]: [...known, ...fresh] } };
      });
    };

    hls.on(Hls.Events.CUES_PARSED, handleCuesParsed);

    return () => {
      hls.off(Hls.Events.CUES_PARSED, handleCuesParsed);
    };
  }, [hlsRef, src]);

  const allCues = useMemo(
    () => (cues.src === src ? (cues.byTrack[activeTrack] ?? []) : []),
    [cues, src, activeTrack],
  );

  // Update active cues based on current video time
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !visible || allCues.length === 0) return;

    const handleTimeUpdate = () => {
      const currentTime = video.currentTime;
      const activeCueTexts: string[] = [];

      for (const cue of allCues) {
        if (
          cue.startTime <= currentTime &&
          cue.endTime >= currentTime &&
          cue.text
        ) {
          activeCueTexts.push(cue.text);
        }
      }

      if (activeCueTexts.length > 0 || activeCues.length > 0) {
        setActiveCues(activeCueTexts);
      }
    };

    video.addEventListener("timeupdate", handleTimeUpdate);
    // After a seek, "timeupdate" comes only when the new position has loaded
    video.addEventListener("seeking", handleTimeUpdate);
    handleTimeUpdate(); // Initial check

    return () => {
      video.removeEventListener("timeupdate", handleTimeUpdate);
      video.removeEventListener("seeking", handleTimeUpdate);
    };
  }, [videoRef, visible, allCues, activeCues.length]);

  // Generate the text shadow style
  const getTextShadow = () => {
    if (!settings.textShadow) return "none";
    return `${settings.shadowBlur}px ${settings.shadowBlur}px ${settings.shadowBlur * 2}px ${settings.shadowColor}`;
  };

  // Generate the text stroke style
  const getTextStroke = () => {
    if (settings.borderWidth === 0) return {};
    return {
      WebkitTextStroke: `${settings.borderWidth}px ${settings.borderColor}`,
      WebkitTextFillColor: settings.textColor,
      paintOrder: "stroke fill",
    };
  };

  const displayCues = showPreview
    ? [t("player.settings.previewSubtitle")]
    : activeCues;

  // A track with no cues yet shows nothing, not the text of the last track
  const shouldShow =
    showPreview || (visible && allCues.length > 0 && displayCues.length > 0);

  if (!shouldShow) {
    return null;
  }

  return (
    <Box
      sx={{
        position: "absolute",
        bottom: 100,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        pointerEvents: "none",
        zIndex: 4,
        padding: 2,
      }}
    >
      <Box
        sx={{
          backgroundColor: hexToRgba(
            settings.backgroundColor,
            settings.backgroundOpacity,
          ),
          padding: "8px 16px",
          borderRadius: 1,
          maxWidth: "80%",
          textAlign: "center",
        }}
      >
        {displayCues.map((cueText, index) => (
          <Typography
            key={index}
            variant="body1"
            sx={{
              color: settings.textColor,
              fontSize: `${settings.textSize}rem`,
              fontFamily: settings.textFont,
              lineHeight: 1.4,
              textShadow: getTextShadow(),
              fontWeight: 500,
              ...getTextStroke(),
            }}
            dangerouslySetInnerHTML={{ __html: cueText }}
          />
        ))}
      </Box>
    </Box>
  );
}
