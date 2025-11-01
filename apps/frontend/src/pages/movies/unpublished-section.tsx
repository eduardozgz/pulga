import { useTranslation } from "react-i18next";

import MovieLink from "./components/MovieLink";
import Section from "./components/Section";
import { useMoviesSection } from "./useMoviesSection";

export default function UnpublishedSection() {
  const { t } = useTranslation();
  const { ref, movies, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useMoviesSection({
      published: false,
    });

  if (movies.length === 0) {
    return null;
  }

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
        <MovieLink key={movie.id} movie={movie} edit />
      ))}
    </Section>
  );
}
