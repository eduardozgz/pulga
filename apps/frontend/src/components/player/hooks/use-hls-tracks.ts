import { useCallback, useEffect, useState } from "react";
import Hls from "hls.js";
import { useTranslation } from "react-i18next";

import type {
  AudioTrack,
  SubtitleTrack,
  VideoQuality,
} from "../player-context";

export interface HLSTracksState {
  audioTracks: AudioTrack[];
  activeAudioTrack: number;
  videoQualities: VideoQuality[];
  activeVideoQuality: number;
  subtitleTracks: SubtitleTrack[];
  activeSubtitleTrack: number;
}

export interface HLSTracksHandlers {
  setActiveAudioTrack: (trackId: number) => void;
  setActiveVideoQuality: (qualityId: number) => void;
  setActiveSubtitleTrack: (trackId: number) => void;
  toggleSubtitles: () => void;
  setupTracks: (hls: Hls) => void;
  clearTracks: () => void;
}

export function useHLSTracks(
  hlsRef: React.RefObject<Hls | null>,
  src: string,
): HLSTracksState & HLSTracksHandlers {
  const { i18n, t } = useTranslation();

  // Track states
  const [audioTracks, setAudioTracks] = useState<AudioTrack[]>([]);
  const [activeAudioTrack, setActiveAudioTrackState] = useState<number>(-1);
  const [videoQualities, setVideoQualities] = useState<VideoQuality[]>([]);
  const [activeVideoQuality, setActiveVideoQualityState] = useState<number>(-1);
  const [subtitleTracks, setSubtitleTracks] = useState<SubtitleTrack[]>([]);
  const [activeSubtitleTrack, setActiveSubtitleTrackState] =
    useState<number>(-1);

  // Setup audio tracks when HLS instance is ready
  const setupAudioTracks = useCallback(
    (hls: Hls) => {
      const updateAudioTracks = () => {
        const tracks = hls.audioTracks.map((track, index) => ({
          id: index,
          name: track.name,
          language: track.lang ?? "unknown",
        }));

        const currentTrack = hls.audioTrack;

        // Set active track, prefer user's language if none selected
        if (currentTrack === -1 && tracks.length > 0) {
          const userLang = i18n.language.split("-")[0] ?? "en";
          const matchingTrack = tracks.findIndex((track) =>
            track.language.toLowerCase().startsWith(userLang.toLowerCase()),
          );

          if (matchingTrack !== -1) {
            hls.audioTrack = matchingTrack;
          }
        }

        setAudioTracks(tracks);
        setActiveAudioTrackState(hls.audioTrack);
      };

      let wasAlternate = false;
      const handleAudioTrackSwitch = (
        _event: string,
        data: { id: number; url: string },
      ) => {
        setActiveAudioTrackState(data.id);

        // Back from an alternate audio to the audio inside the stream (a
        // stream without video), hls.js loads the stream again only after a
        // seek
        if (wasAlternate && !data.url && hls.media) {
          const time = hls.media.currentTime;
          hls.media.currentTime = time;
        }
        wasAlternate = !!data.url;
      };

      // Listen to various events to catch when tracks become available
      hls.on(Hls.Events.MANIFEST_PARSED, updateAudioTracks);
      hls.on(Hls.Events.LEVEL_LOADED, updateAudioTracks);
      hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, updateAudioTracks);
      hls.on(Hls.Events.AUDIO_TRACK_SWITCHED, handleAudioTrackSwitch);

      // Try to update immediately in case tracks are already loaded
      if (hls.audioTracks.length > 0) {
        updateAudioTracks();
      }

      // Also try after a short delay to catch tracks that load very quickly
      setTimeout(() => {
        if (hls.audioTracks.length > 0) {
          updateAudioTracks();
        }
      }, 100);
    },
    [i18n.language],
  );

  // Setup video qualities when HLS instance is ready
  const setupVideoQualities = useCallback((hls: Hls) => {
    const updateVideoQualities = () => {
      const levels = hls.levels.map((level, index) => {
        return {
          id: index,
          height: level.height,
          width: level.width,
          bitrate: level.bitrate,
          name: level.name,
        };
      });

      // Add auto quality option
      const qualities: VideoQuality[] = [
        { id: -1, height: 0, bitrate: 0, name: "Auto", width: 0 },
        ...levels,
      ];

      setVideoQualities(qualities);
      // Show -1 (Auto) if auto level is enabled, otherwise show current level
      setActiveVideoQualityState(hls.autoLevelEnabled ? -1 : hls.currentLevel);
    };

    const handleLevelSwitch = (_event: string, data: { level: number }) => {
      // If auto level is enabled, keep showing -1 (Auto) in UI
      // even though HLS switches to specific levels internally
      if (hls.autoLevelEnabled) {
        setActiveVideoQualityState(-1);
      } else {
        setActiveVideoQualityState(data.level);
      }
    };

    hls.on(Hls.Events.MANIFEST_PARSED, updateVideoQualities);
    hls.on(Hls.Events.LEVEL_SWITCHED, handleLevelSwitch);

    updateVideoQualities();
  }, []);

  // Setup subtitle tracks when HLS instance is ready
  const setupSubtitleTracks = useCallback((hls: Hls) => {
    const updateSubtitleTracks = () => {
      const tracks = hls.subtitleTracks.map((track, index) => ({
        id: index,
        name: track.name,
        language: track.lang ?? "unknown",
      }));

      // Add "Off" option
      const allTracks: SubtitleTrack[] = [
        { id: -1, name: "Off", language: "none" },
        ...tracks,
      ];

      setSubtitleTracks(allTracks);
      setActiveSubtitleTrackState(hls.subtitleTrack);
    };

    const handleSubtitleTrackSwitch = (
      _event: string,
      data: { id: number },
    ) => {
      setActiveSubtitleTrackState(data.id);
    };

    // Listen to events to catch when tracks become available
    hls.on(Hls.Events.MANIFEST_PARSED, updateSubtitleTracks);
    hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, updateSubtitleTracks);
    hls.on(Hls.Events.SUBTITLE_TRACK_SWITCH, handleSubtitleTrackSwitch);

    // Try to update immediately in case tracks are already loaded
    if (hls.subtitleTracks.length > 0) {
      updateSubtitleTracks();
    }
  }, []);

  // Setup all tracks
  const setupTracks = useCallback(
    (hls: Hls) => {
      setupAudioTracks(hls);
      setupVideoQualities(hls);
      setupSubtitleTracks(hls);
    },
    [setupAudioTracks, setupVideoQualities, setupSubtitleTracks],
  );

  // Clear all tracks
  const clearTracks = useCallback(() => {
    setAudioTracks([]);
    setActiveAudioTrackState(-1);
    setVideoQualities([]);
    setActiveVideoQualityState(-1);
    setSubtitleTracks([]);
    setActiveSubtitleTrackState(-1);
  }, []);

  // Cleanup tracks when source changes
  useEffect(() => {
    const hls = hlsRef.current;

    return () => {
      if (!hls) return;

      // Remove all listeners (they'll be re-added when new HLS instance is created)
      hls.removeAllListeners();
    };
  }, [src, hlsRef]);

  // Handler to change audio track
  const setActiveAudioTrack = useCallback(
    (trackId: number) => {
      if (!hlsRef.current) return;
      hlsRef.current.audioTrack = trackId;
    },
    [hlsRef],
  );

  // Handler to change video quality
  const setActiveVideoQuality = useCallback(
    (qualityId: number) => {
      if (!hlsRef.current) return;
      hlsRef.current.currentLevel = qualityId;
      // Immediately update UI state to reflect user's selection
      setActiveVideoQualityState(qualityId);
    },
    [hlsRef],
  );

  // Handler to change subtitle track
  const setActiveSubtitleTrack = useCallback(
    (trackId: number) => {
      if (!hlsRef.current) return;
      hlsRef.current.subtitleTrack = trackId;
    },
    [hlsRef],
  );

  // Toggle subtitles on/off
  const toggleSubtitles = useCallback(() => {
    if (activeSubtitleTrack === -1) {
      // Enable subtitles - try to find track matching user's language
      const userTrackLangCode = String(t("_trackLangCode")); // e.g., "eng", "spa"
      const userLang = i18n.language.split("-")[0]?.toLowerCase() ?? "en"; // e.g., "en", "es"

      // Helper function to check if a track language matches the user's language
      const isLanguageMatch = (trackLang: string): boolean => {
        const trackLangLower = trackLang.toLowerCase();
        const userTrackLangLower = userTrackLangCode.toLowerCase();

        // Try exact match (e.g., "eng" === "eng")
        if (trackLangLower === userTrackLangLower) return true;

        // Try ISO 639-1 match (e.g., "en" matches "eng")
        if (trackLangLower === userLang) return true;

        // Try if track starts with user's language (e.g., "en-US" starts with "en")
        if (trackLangLower.startsWith(userLang)) return true;

        // Try if user's 3-letter code starts with track (e.g., "eng" starts with "en")
        if (userTrackLangLower.startsWith(trackLangLower)) return true;

        return false;
      };

      // Find subtitle track matching user's language (excluding "Off" at index 0)
      const matchingTrack = subtitleTracks.findIndex(
        (track, index) => index > 0 && isLanguageMatch(track.language),
      );

      // If found, use it; otherwise use first available track (index 1, skipping "Off")
      const trackToEnable =
        matchingTrack !== -1
          ? matchingTrack
          : subtitleTracks.length > 1
            ? 1
            : -1;

      if (trackToEnable !== -1) {
        // Convert from subtitleTracks array index to actual HLS track ID
        // subtitleTracks has "Off" at index 0, so actual HLS track is index - 1
        const hlsTrackId = trackToEnable - 1;
        setActiveSubtitleTrack(hlsTrackId);
      }
    } else {
      // Disable subtitles
      setActiveSubtitleTrack(-1);
    }
  }, [
    activeSubtitleTrack,
    subtitleTracks,
    setActiveSubtitleTrack,
    t,
    i18n.language,
  ]);

  return {
    // State
    audioTracks,
    activeAudioTrack,
    videoQualities,
    activeVideoQuality,
    subtitleTracks,
    activeSubtitleTrack,
    // Handlers
    setActiveAudioTrack,
    setActiveVideoQuality,
    setActiveSubtitleTrack,
    toggleSubtitles,
    setupTracks,
    clearTracks,
  };
}
