import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import type { Movie } from "@app/common/schemas/movie";

import { api } from "~/lib/api";

export function usePrefetchMovie() {
  const queryClient = useQueryClient();
  const { i18n } = useTranslation();

  return useCallback(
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
}
