import { useTranslation } from "react-i18next";

import MovieLink from "./components/MovieLink";
import Section from "./components/Section";
import { useMoviesSection } from "./useMoviesSection";
import { usePrefetchMovie } from "./usePrefetchMovie";

export default function NoGenreSection() {
  const { t } = useTranslation();
  const { setScrollContainerRef, setLastItemRef, movies, endPadding } =
    useMoviesSection({
      tmdbGenresIds: [],
      published: true,
    });
  const prefetchMovie = usePrefetchMovie();

  return (
    <Section
      ref={setScrollContainerRef}
      title={t("page.movies.sections.no-genre")}
      endPadding={endPadding}
    >
      {movies.map((movie, index, array) => {
        const isLastItem = index === array.length - 1;
        const ref = isLastItem ? setLastItemRef : undefined;
        return (
          <MovieLink
            ref={ref}
            key={`no-genre-section-movie-${movie.id}`}
            movie={movie}
            onFocus={prefetchMovie(movie)}
            onMouseEnter={prefetchMovie(movie)}
          />
        );
      })}
    </Section>
  );
}
