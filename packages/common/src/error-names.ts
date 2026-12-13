export const KnownErrorNames = [
  "UNKNOWN_ERROR",
  "UNAUTHORIZED",
  "NOT_FOUND",
  "FORBIDDEN",
  "BAD_REQUEST",
  "INTERNAL_SERVER_ERROR",
  "NO_READY_TRANSCODING",
  "TRANSCODINGS_FROZEN",
  "TRANSCODING_NOT_FOUND",
  "INVALID_MEDIA_FILE",
  "NO_PLAYABLE_STREAM",
  "CHECKSUM_MISMATCH",
] as const;
export type KnownErrorNames = (typeof KnownErrorNames)[number];
