import { useTranslation } from "react-i18next";

import MovieLink from "./components/MovieLink";
import Section from "./components/Section";
import { useMoviesSection } from "./useMoviesSection";
import { usePrefetchMovie } from "./usePrefetchMovie";

export default function RecentlyPublishedSection() {
  const { t } = useTranslation();
  const { setScrollContainerRef, setLastItemRef, movies, endPadding } =
    useMoviesSection({
      published: true,
      sortBy: "publishedAt",
      sortOrder: "desc",
    });

  const prefetchMovie = usePrefetchMovie();

  return (
    <Section
      ref={setScrollContainerRef}
      title={t("page.movies.sections.recently-published")}
      endPadding={endPadding}
    >
      {movies.map((movie, index, array) => {
        const isLastItem = index === array.length - 1;
        const ref = isLastItem ? setLastItemRef : undefined;
        return (
          <MovieLink
            ref={ref}
            key={`recently-published-section-movie-${movie.id}`}
            movie={movie}
            onFocus={prefetchMovie(movie)}
            onMouseEnter={prefetchMovie(movie)}
          />
        );
      })}
    </Section>
  );
}
