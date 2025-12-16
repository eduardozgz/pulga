import type { TmdbGenre } from "@app/common/schemas/tmdb";

import MovieLink from "./components/MovieLink";
import Section from "./components/Section";
import { useMoviesSection } from "./useMoviesSection";
import { usePrefetchMovie } from "./usePrefetchMovie";

export default function GenreSection({ genre }: { genre: TmdbGenre }) {
  const { setScrollContainerRef, setLastItemRef, movies, endPadding } =
    useMoviesSection({
      tmdbGenresIds: [genre.id],
      published: true,
    });

  const prefetchMovie = usePrefetchMovie();

  return (
    <Section
      ref={setScrollContainerRef}
      title={genre.name}
      endPadding={endPadding}
    >
      {movies.map((movie, index, array) => {
        const isLastItem = index === array.length - 1;
        const ref = isLastItem ? setLastItemRef : undefined;
        return (
          <MovieLink
            ref={ref}
            key={`genre-section-movie-${movie.id}`}
            movie={movie}
            onFocus={prefetchMovie(movie)}
            onMouseEnter={prefetchMovie(movie)}
          />
        );
      })}
    </Section>
  );
}
