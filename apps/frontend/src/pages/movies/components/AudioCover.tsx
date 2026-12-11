import type { Movie } from "@app/common/schemas/movie";
import type { TmdbMovieDetails } from "@app/common/schemas/tmdb";

import RandomGradient from "~/components/RandomGradient";

/** What the player shows while a stream has no video. It fills the player. */
export default function AudioCover({
  movie,
  tmdbMovie,
  gradientSeed,
}: {
  movie?: Movie;
  tmdbMovie?: TmdbMovieDetails;
  gradientSeed?: number | string;
}) {
  const title = tmdbMovie?.title ?? movie?.altTitle;
  const posterUrl = tmdbMovie?.posterUrl;
  const backdropUrl = tmdbMovie?.backdropUrl ?? posterUrl;

  return (
    <div className="@container absolute inset-0 overflow-hidden">
      {backdropUrl ? (
        <div
          className="absolute -inset-10 bg-cover bg-center blur-2xl"
          style={{ backgroundImage: `url(${backdropUrl})` }}
        />
      ) : (
        <RandomGradient seed={gradientSeed ?? movie?.id} />
      )}
      <div className="absolute inset-0 bg-black/50" />

      {/* The bottom padding keeps the content above the controls */}
      <div className="relative flex h-full flex-col items-center justify-center gap-6 p-6 pb-28 @2xl:flex-row @2xl:gap-10">
        {posterUrl && (
          <div className="relative aspect-2/3 h-2/5 max-h-[420px] shrink-0 overflow-hidden rounded-md shadow-2xl @2xl:h-4/5">
            <div
              className="absolute -inset-4 bg-cover bg-center blur-lg"
              style={{ backgroundImage: `url(${posterUrl})` }}
            />
            <img
              src={posterUrl}
              alt=""
              className="relative h-full w-full object-contain"
            />
          </div>
        )}
        <div className="flex max-w-xl flex-col gap-3 text-center text-white @2xl:text-left">
          <h2 className="text-2xl font-bold @2xl:text-4xl">{title}</h2>
          {tmdbMovie?.overview && (
            <p className="line-clamp-3 text-sm text-white/80 @2xl:line-clamp-6 @2xl:text-base">
              {tmdbMovie.overview}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
