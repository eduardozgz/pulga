import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { api } from "~/lib/api";
import MovieLink from "./components/MovieLink";
import Section from "./components/Section";

export default function UnpublishedSection() {
  const { t } = useTranslation();
  const { data: movies } = useQuery(
    api.movies.getUnpublishedMovies.queryOptions(),
  );

  if (!movies) {
    return null;
  }

  if (movies.length === 0) {
    return null;
  }

  return (
    <Section title={t("page.movies.sections.unpublished")}>
      {movies.map((movie) => (
        <MovieLink key={movie.id} movie={movie} edit />
      ))}
    </Section>
  );
}
