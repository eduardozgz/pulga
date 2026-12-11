import type { Transcoding } from "@app/common/schemas/transcodings";

import { rawApi } from "./api";

/**
 * The playlist of the ready outputs of a movie, or null while no video or
 * audio output is ready. The server refuses a playlist with neither.
 */
export const getPlaylistUrl = (
  movieId: string,
  transcodings: Transcoding[],
): string | null => {
  const ready = transcodings.filter((t) => t.ready);
  if (!ready.some((t) => t.type === "VIDEO" || t.type === "AUDIO")) {
    return null;
  }

  return rawApi.movies.generatePlaylistUrl(
    movieId,
    ready.map((t) => t.id),
  );
};
