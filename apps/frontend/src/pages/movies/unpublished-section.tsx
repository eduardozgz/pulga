import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { api } from "~/lib/api";
import { LinkBehavior } from "~/lib/mui-rr";
import { routes } from "~/routes";
import Poster from "./components/Poster";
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
        <LinkBehavior
          href={routes.movies.edit.$buildPath({ params: { id: movie.id } })}
          key={movie.id}
        >
          <Poster movie={movie} />
        </LinkBehavior>
      ))}
    </Section>
  );
}
