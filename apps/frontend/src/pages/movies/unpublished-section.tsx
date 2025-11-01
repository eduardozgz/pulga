import { useTranslation } from "react-i18next";

import MovieLink from "./components/MovieLink";
import Section from "./components/Section";
import { useMoviesSection } from "./useMoviesSection";

export default function UnpublishedSection() {
  const { t } = useTranslation();
  const {
    ref,
    movies,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    prefetchMovie,
  } = useMoviesSection({
    published: false,
  });

  return (
    <Section
      ref={ref}
      title={t("page.movies.sections.unpublished")}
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
          edit
          onFocus={prefetchMovie(movie)}
          onMouseEnter={prefetchMovie(movie)}
        />
      ))}
    </Section>
  );
}
