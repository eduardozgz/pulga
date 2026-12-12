// Mux delay of the MPEG-TS segments, in seconds. It is the default of FFmpeg,
// set explicitly because the subtitle files depend on it.
// FFmpeg starts the timestamps of the segments at two times this value.
export const MPEG_TS_MUX_DELAY_SECONDS = 0.7;
export const MPEG_TS_START_SECONDS = 2 * MPEG_TS_MUX_DELAY_SECONDS;

// Length of the HLS segments. Each video segment starts with a key frame.
export const SEGMENT_SECONDS = 4;
