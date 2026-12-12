// Mux delay of the MPEG-TS segments, in seconds. It is the default of FFmpeg,
// set explicitly because the subtitle files depend on it.
// FFmpeg starts the timestamps of the segments at two times this value.
export const MPEG_TS_MUX_DELAY_SECONDS = 0.7;
export const MPEG_TS_START_SECONDS = 2 * MPEG_TS_MUX_DELAY_SECONDS;

// Length of the HLS segments. Each video segment starts with a key frame.
export const SEGMENT_SECONDS = 4;

// Largest output width and height: the hardware encoders stop at 4096
export const MAX_OUTPUT_SIZE = 4096;

// Text-based subtitle codecs (not bitmap-based)
export const TEXT_SUBTITLE_CODECS = new Set([
  "subrip", // SRT
  "ass", // ASS/SSA
  "ssa", // SSA
  "webvtt", // WebVTT
  "mov_text", // MP4 text
  "text", // Generic text
  "srt", // SRT alternative name
  "microdvd", // MicroDVD
  "subviewer", // SubViewer
  "subviewer1", // SubViewer 1.0
]);
