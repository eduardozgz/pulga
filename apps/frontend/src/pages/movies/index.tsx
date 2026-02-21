import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Outlet } from "react-router";
import { useTypedSearchParams } from "react-router-typesafe-routes";

import { hasPermission, Permission } from "@app/common/permissions";

import { api } from "~/lib/api";
import { useAssertedSession } from "~/lib/useAssertedSession";
import { routes } from "~/routes";
import MoviesPageBar from "./components/MoviesPageBar/index";
import FilterSection from "./filter-section";
import GenreSection from "./genre-section";
import NoGenreSection from "./nogenre-section";
import RecentlyPublishedSection from "./recently-published-section";
import UnpublishedSection from "./unpublished-section";
import UploadingSection from "./uploading-section";

export default function Movies() {
  const { i18n } = useTranslation();
  const session = useAssertedSession();
  const [filter, setFilter] = useTypedSearchParams(routes.movies);

  // Always visible scroll bar to prevent layout shifting when loading filtered movies
  useEffect(() => {
    const { style } = window.document.documentElement;
    const prevValue = style.overflowY;
    style.overflowY = "scroll";
    return () => {
      style.overflowY = prevValue;
    };
  }, []);

  const { data: genres } = useQuery(
    api.tmdb.getGenres.queryOptions(i18n.language),
  );

  const { data: displayableSections } = useQuery(
    api.movies.getDisplayableSections.queryOptions(),
  );

  const genresToDisplay = useMemo(() => {
    return genres?.filter((genre) =>
      displayableSections?.genres.includes(genre.id),
    );
  }, [genres, displayableSections]);

  const wantsToFilter = useMemo(() => {
    return (
      !!filter.search?.length ||
      !!filter.genre?.length ||
      filter.year !== undefined
    );
  }, [filter]);

  return (
    <>
      <MoviesPageBar filter={filter} onFilterChange={setFilter} />
      <div className="flex flex-col gap-9 p-6 px-0">
        {wantsToFilter ? (
          <FilterSection filter={filter} />
        ) : (
          <>
            {hasPermission(session.user.permissions, Permission.UPLOADER) && (
              <UploadingSection />
            )}
            {hasPermission(session.user.permissions, Permission.PROCESSOR) &&
              displayableSections?.unpublishedMovies && <UnpublishedSection />}
            {displayableSections?.hasRecentlyPublished && (
              <RecentlyPublishedSection />
            )}
            {genresToDisplay?.map((genre) => (
              <GenreSection key={genre.id} genre={genre} />
            ))}
            {displayableSections?.hasNoGenreMovies && <NoGenreSection />}
          </>
        )}
      </div>
      <Outlet />
    </>
  );
}
