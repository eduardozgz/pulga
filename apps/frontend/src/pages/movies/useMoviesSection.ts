import { useCallback, useMemo, useState } from "react";
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import type { Movie } from "@app/common/schemas/movie";

import { api, rawApi } from "~/lib/api";
import { useIntersectionObserver } from "~/lib/useIntersectionObserver";

// Poster width (200px) + gap spacing (1rem = 16px)
const POSTER_WIDTH_WITH_GAP = 216;

interface UseMoviesSectionOptions {
  tmdbGenresIds?: number[];
  published: boolean;
  enabled?: boolean;
  sortBy?: "publishedAt";
  sortOrder?: "asc" | "desc";
}

export function useMoviesSection({
  tmdbGenresIds,
  published,
  enabled = true,
  sortBy,
  sortOrder,
}: UseMoviesSectionOptions) {
  const { i18n } = useTranslation();
  const [containerWidth, setContainerWidth] = useState(0);
  const queryClient = useQueryClient();
  // Ref callback that measures the container and observes resize
  const measureRef = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;

    // Initial measurement
    setContainerWidth(node.offsetWidth);

    // Observe resize
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerWidth(entry.contentRect.width);
      }
    });

    resizeObserver.observe(node);

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  // Calculate how many posters fit in the container width (round up) and multiply by 2
  const pageSize = Math.max(
    Math.ceil(containerWidth / POSTER_WIDTH_WITH_GAP) * 2,
    2,
  );

  // Calculate scroll margin as half a page of posters
  const scrollMargin = `${Math.floor((pageSize / 2) * POSTER_WIDTH_WITH_GAP)}px`;

  const { ref: intersectionRef, isIntersecting } = useIntersectionObserver({
    scrollMargin,
    freezeOnceVisible: true,
  });

  // Combine both refs
  const ref = useCallback(
    (node: HTMLDivElement | null) => {
      measureRef(node);
      if (typeof intersectionRef === "function") {
        intersectionRef(node);
      }
    },
    [measureRef, intersectionRef],
  );

  const {
    data: moviesData,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: api.movies.getMany.queryKey({
      tmdbGenresIds,
      published,
      sortBy,
      sortOrder,
    }),
    queryFn: ({ pageParam }) =>
      rawApi.movies.getMany({
        tmdbGenresIds,
        published,
        skip: pageParam,
        limit: pageSize,
        sortBy,
        sortOrder,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const totalFetched = allPages.flat().length;
      return lastPage.length === pageSize ? totalFetched : undefined;
    },
    enabled: enabled && isIntersecting,
  });

  const movies = useMemo(() => moviesData?.pages.flat() ?? [], [moviesData]);

  const { data: tmdbMovies } = useQuery({
    ...api.tmdb.getMovieDetailsBulk.queryOptions(
      movies.map((movie) => movie.tmdbId).filter((id) => id !== null),
      i18n.language,
    ),
    enabled: isIntersecting && movies.length > 0,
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
    ref,
    movies: moviesWithDetails,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isIntersecting,
    prefetchMovie,
  };
}
