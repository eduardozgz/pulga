import { useTranslation } from "react-i18next";

import MovieLink from "./components/MovieLink";
import Section from "./components/Section";
import { useMoviesSection } from "./useMoviesSection";

export default function RecentlyPublishedSection() {
  const { t } = useTranslation();
  const {
    ref,
    movies,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    prefetchMovie,
  } = useMoviesSection({
    published: true,
    sortBy: "publishedAt",
    sortOrder: "desc",
  });

  return (
    <Section
      ref={ref}
      title={t("page.movies.sections.recently-published")}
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
