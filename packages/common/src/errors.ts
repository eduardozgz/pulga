export const KnownErrorNames = [
  "UNKNOWN_ERROR",
  "UNAUTHORIZED",
  "NOT_FOUND",
  "FORBIDDEN",
  "BAD_REQUEST",
  "INTERNAL_SERVER_ERROR",
  "NO_READY_TRANSCODING",
  "TRANSCODINGS_FROZEN",
  "INVALID_MEDIA_FILE",
] as const;
export type KnownErrorNames = (typeof KnownErrorNames)[number];

export class KnownError extends Error {
  constructor(
    public message: KnownErrorNames,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}
