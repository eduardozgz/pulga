import type { Events } from "hls.js";
import { useEffect, useState } from "react";
import { Box, Typography } from "@mui/material";
import Hls from "hls.js";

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

  if (!visible || activeCues.length === 0) {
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
          backgroundColor: "rgba(0, 0, 0, 0.8)",
          padding: "8px 16px",
          borderRadius: 1,
          maxWidth: "80%",
          textAlign: "center",
        }}
      >
        {activeCues.map((cueText, index) => (
          <Typography
            key={index}
            variant="body1"
            sx={{
              color: "white",
              fontSize: "1.2rem",
              lineHeight: 1.4,
              textShadow: "2px 2px 4px rgba(0, 0, 0, 0.9)",
              fontWeight: 500,
            }}
            dangerouslySetInnerHTML={{ __html: cueText }}
          />
        ))}
      </Box>
    </Box>
  );
}
