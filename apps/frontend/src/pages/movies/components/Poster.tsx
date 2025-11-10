import { useMemo } from "react";

import type { Movie } from "@app/common/schemas/movie";
import type { TmdbMovieDetails } from "@app/common/schemas/tmdb";

import { cn } from "~/lib/cn";
import { randomGradient as randomGradientFn } from "~/lib/randomGradient";
import { useIntersectionObserver } from "~/lib/useIntersectionObserver";

export default function Poster({
  movie,
  tmdbMovie,
  className,
  children,
  disableGradient,
  onClick,
}: {
  movie?: Movie;
  tmdbMovie?: TmdbMovieDetails;
  className?: string;
  children?: React.ReactNode;
  disableGradient?: boolean;
  onClick?: () => void;
}) {
  const { isIntersecting, ref } = useIntersectionObserver({
    threshold: 0.01,
    freezeOnceVisible: true,
    rootMargin: "500px",
    scrollMargin: "700px",
  });

  const randomGradient = useMemo(
    () => (disableGradient ? undefined : randomGradientFn()),
    [disableGradient],
  );

  return (
    <div
      ref={ref}
      className={cn(
        "h-[300px] w-[200px] min-w-[200px] overflow-hidden rounded-md bg-primary/20 bg-cover bg-center select-none",
        className,
      )}
      style={
        isIntersecting && tmdbMovie?.posterUrl
          ? {
              backgroundImage: `url(${tmdbMovie.posterUrl})`,
            }
          : {
              backgroundImage: randomGradient,
              backgroundBlendMode: "screen",
            }
      }
      onClick={onClick}
    >
      {children ??
        (!movie?.tmdbId && (
          <div className="relative h-full w-full">
            <div className="absolute top-0 right-0 bottom-0 left-0 flex flex-col items-center justify-center gap-2">
              <span className="text-4xl mix-blend-overlay">?</span>
            </div>

            <div className="absolute right-0 bottom-0 left-0 flex flex-col items-center justify-center gap-1 pb-2">
              <span className="max-w-full overflow-hidden px-2 text-sm text-ellipsis whitespace-nowrap text-white mix-blend-overlay">
                {tmdbMovie?.title ?? movie?.altTitle}
              </span>
            </div>
          </div>
        ))}
    </div>
  );
}
