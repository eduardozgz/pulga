import type { Events } from "hls.js";
import { useEffect, useState } from "react";
import { Box, Typography } from "@mui/material";
import Hls from "hls.js";
import { useTranslation } from "react-i18next";

import { useCaptionSettings } from "./caption-settings-context";

interface SubtitleDisplayProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  hlsRef: React.RefObject<Hls | null>;
  visible: boolean;
}

export function SubtitleDisplay({
  videoRef,
  hlsRef,
  visible,
}: SubtitleDisplayProps) {
  const { t } = useTranslation();
  const { settings, showPreview } = useCaptionSettings();
  const [activeCues, setActiveCues] = useState<string[]>([]);
  const [allCues, setAllCues] = useState<VTTCue[]>([]);

  // Listen to HLS.js subtitle events to collect all cues
  useEffect(() => {
    const hls = hlsRef.current;
    if (!hls) return;

    const handleCuesParsed = (
      _event: Events.CUES_PARSED,
      data: { track: string; cues: VTTCue[] },
    ) => {
      setAllCues(data.cues);
    };

    hls.on(Hls.Events.CUES_PARSED, handleCuesParsed);

    return () => {
      hls.off(Hls.Events.CUES_PARSED, handleCuesParsed);
    };
  }, [hlsRef]);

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
    handleTimeUpdate(); // Initial check

    return () => {
      video.removeEventListener("timeupdate", handleTimeUpdate);
    };
  }, [videoRef, visible, allCues, activeCues.length]);

  // Helper to convert hex to rgba
  const hexToRgba = (hex: string, alpha: number) => {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };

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
    ? [t("player.settings.previewCaption")]
    : activeCues;

  const shouldShow = showPreview || (visible && displayCues.length > 0);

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
