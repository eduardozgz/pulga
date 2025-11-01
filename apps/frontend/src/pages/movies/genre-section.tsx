import type { TmdbGenre } from "@app/common/schemas/tmdb";

import MovieLink from "./components/MovieLink";
import Section from "./components/Section";
import { useMoviesSection } from "./useMoviesSection";

export default function GenreSection({ genre }: { genre: TmdbGenre }) {
  const {
    ref,
    movies,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    prefetchMovie,
  } = useMoviesSection({
    tmdbGenresIds: [genre.id],
    published: true,
  });

  return (
    <Section
      ref={ref}
      title={genre.name}
      onLoadMore={() => {
        if (!isFetchingNextPage && hasNextPage) {
          void fetchNextPage();
        }
      }}
      hasMore={hasNextPage}
    >
      {movies.map((movie) => (
        <MovieLink
          key={movie.id}
          movie={movie}
          onFocus={prefetchMovie(movie)}
          onMouseEnter={prefetchMovie(movie)}
        />
      ))}
    </Section>
  );
}
