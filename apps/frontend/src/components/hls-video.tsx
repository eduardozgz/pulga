import { forwardRef, useEffect, useRef } from "react";
import Hls from "hls.js";

export interface HLSVideoProps
  extends React.VideoHTMLAttributes<HTMLVideoElement> {
  src: string;
  onHlsError?: (error: Error) => void;
  onHlsInstance?: (hls: Hls | null) => void;
}

export const HLSVideo = forwardRef<HTMLVideoElement, HLSVideoProps>(
  (
    { src, onHlsError, onHlsInstance, controls = false, ...videoProps },
    ref,
  ) => {
    const internalRef = useRef<HTMLVideoElement>(null);
    const hlsRef = useRef<Hls | null>(null);
    const onErrorRef = useRef<((error: Error) => void) | undefined>(undefined);
    const onHlsInstanceRef = useRef<((hls: Hls | null) => void) | undefined>(
      undefined,
    );

    // Merge refs - expose video element
    useEffect(() => {
      if (typeof ref === "function") {
        ref(internalRef.current);
      } else if (ref) {
        ref.current = internalRef.current;
      }
    }, [ref]);

    useEffect(() => {
      onErrorRef.current = onHlsError;
    }, [onHlsError]);

    useEffect(() => {
      onHlsInstanceRef.current = onHlsInstance;
    }, [onHlsInstance]);

    // Initialize HLS
    useEffect(() => {
      const video = internalRef.current;
      if (!video || !src) return;

      // Check if HLS is supported
      if (Hls.isSupported()) {
        const hls = new Hls({
          // Enable variable bitrate and adaptive streaming
          enableWorker: true,
          lowLatencyMode: false,
          backBufferLength: 90,

          // Optimal settings for quality
          maxBufferLength: 30,
          maxMaxBufferLength: 600,
          maxBufferSize: 60 * 1000 * 1000, // 60MB
          maxBufferHole: 0.5,

          // ABR (Adaptive Bitrate) configuration
          abrEwmaDefaultEstimate: 500000, // 500kbps initial estimate
          abrBandWidthFactor: 0.95,
          abrBandWidthUpFactor: 0.7,
          abrMaxWithRealBitrate: true,

          // Codec preferences - prefer more efficient codecs
          preferManagedMediaSource: true,

          // Enable subtitle support
          enableWebVTT: true,
          renderTextTracksNatively: false,
        });

        hlsRef.current = hls;
        onHlsInstanceRef.current?.(hls);

        // Load the source
        hls.loadSource(src);
        hls.attachMedia(video);

        // Error handling
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            switch (data.type) {
              case Hls.ErrorTypes.NETWORK_ERROR:
                console.error(
                  "Fatal network error encountered, trying to recover",
                  data,
                );
                hls.startLoad();
                break;
              case Hls.ErrorTypes.MEDIA_ERROR:
                console.error(
                  "Fatal media error encountered, trying to recover",
                );
                hls.recoverMediaError();
                break;
              default:
                console.error("Fatal error, cannot recover", data);
                onErrorRef.current?.(
                  new Error(`HLS Error: ${data.type} - ${data.details}`),
                );
                hls.destroy();
                break;
            }
          }
        });

        return () => {
          hls.destroy();
          hlsRef.current = null;
          onHlsInstanceRef.current?.(null);
        };
      } else {
        console.error("HLS is not supported in this browser");
        onErrorRef.current?.(new Error("HLS is not supported in this browser"));
      }
    }, [src]);

    return (
      <video
        ref={internalRef}
        controls={controls}
        playsInline
        preload="metadata"
        {...videoProps}
      />
    );
  },
);

HLSVideo.displayName = "HLSVideo";
