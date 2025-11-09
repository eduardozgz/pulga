import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import type { Movie } from "@app/common/schemas/movie";

import { api, rawApi } from "~/lib/api";
import { useInfiniteScrollSection } from "~/lib/useInfiniteScrollSection";

// Poster width (200px) + gap spacing (4 = 1rem = 16px)
const POSTER_WIDTH_WITH_GAP = 216 + 16;

// Section height (348px) + gap spacing (9 = 2.25rem = 36px)
const SECTION_HEIGHT_WITH_GAP = 348 + 36;

interface UseMoviesSectionOptions {
  tmdbGenresIds?: number[];
  published: boolean;
  sortBy?: "publishedAt";
  sortOrder?: "asc" | "desc";
}

export function useMoviesSection({
  tmdbGenresIds,
  published,
  sortBy,
  sortOrder,
}: UseMoviesSectionOptions) {
  const { i18n } = useTranslation();
  const queryClient = useQueryClient();

  const queryParams = useMemo(
    () => ({
      tmdbGenresIds,
      published,
      sortBy,
      sortOrder,
    }),
    [tmdbGenresIds, published, sortBy, sortOrder],
  );

  const {
    setScrollContainerRef,
    setLastItemRef,
    items: movies,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isScrollContainerIntersecting,
    endPadding,
  } = useInfiniteScrollSection({
    queryKey: api.movies.getMany.queryKey,
    queryFn: rawApi.movies.getMany,
    queryParams,
    scrollDirection: "horizontal",
    itemSizeWithGap: POSTER_WIDTH_WITH_GAP,
    loadMultiplier: 2,
    rootMarginForFirstLoad: SECTION_HEIGHT_WITH_GAP * 2, // 2 rows of posters
  });

  const { data: tmdbMovies } = useQuery({
    ...api.tmdb.getMovieDetailsBulk.queryOptions(
      movies.map((movie) => movie.tmdbId).filter((id) => id !== null),
      i18n.language,
    ),
    enabled: isScrollContainerIntersecting && movies.length > 0,
    placeholderData: (previousData) => previousData,
  });

  const moviesWithDetails = useMemo(() => {
    if (!tmdbMovies) return movies;

    return movies.map((movie) => {
      if (!movie.tmdbId) return movie;

      const tmdbMovie = tmdbMovies[movie.tmdbId];

      if (!tmdbMovie) return movie;
      return {
        ...movie,
        tmdb: tmdbMovie,
      };
    });
  }, [movies, tmdbMovies]);

  const prefetchMovie = useCallback(
    (movie: Movie) => async () => {
      void queryClient.prefetchQuery(api.movies.get.queryOptions(movie.id));

      if (!movie.tmdbId) return;

      const tmdbMovie = await queryClient.fetchQuery(
        api.tmdb.getMovieDetails.queryOptions(movie.tmdbId, i18n.language),
      );

      if (!tmdbMovie.backdropUrl) return;

      await fetch(tmdbMovie.backdropUrl);
    },

    [queryClient, i18n.language],
  );

  return {
    setScrollContainerRef,
    setLastItemRef,
    movies: moviesWithDetails,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isScrollContainerIntersecting,
    prefetchMovie,
    endPadding,
  };
}
