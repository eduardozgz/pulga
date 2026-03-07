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
