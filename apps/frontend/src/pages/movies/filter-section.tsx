import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { api } from "~/lib/api";
import MovieLink from "./components/MovieLink";
import NoMoviesFound from "./components/NoMoviesFound";
import { usePrefetchMovie } from "./usePrefetchMovie";

export default function FilterSection({
  filter,
}: {
  filter: {
    year?: number | undefined;
    genre?: number[] | undefined;
    search?: string;
  };
}) {
  const { i18n } = useTranslation();
  const prefetchMovie = usePrefetchMovie();

  const filterParams = {
    ...(filter.search?.length && { search: filter.search }),
    ...(filter.genre?.length && { tmdbGenresIds: filter.genre }),
    ...(filter.year !== undefined && { year: filter.year }),
    published: true,
    sortBy: "publishedAt",
    sortOrder: "desc",
  } as const;

  const moviesQuery = useQuery({
    ...api.movies.getMany.queryOptions(filterParams),
  });

  const movies = useMemo(() => {
    return moviesQuery.data ?? [];
  }, [moviesQuery.data]);

  const { data: tmdbMovies } = useQuery({
    ...api.tmdb.getMovieDetailsBulk.queryOptions(
      movies.map((movie) => movie.tmdbId).filter((id) => id !== null),
      i18n.language,
    ),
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

  if (moviesQuery.isFetching) {
    return null;
  }

  return moviesWithDetails.length ? (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4 p-6">
      {moviesWithDetails.map((movie) => (
        <MovieLink
          posterClassName="w-full"
          key={`filter-section-movie-${movie.id}`}
          movie={movie}
          onFocus={prefetchMovie(movie)}
          onMouseEnter={prefetchMovie(movie)}
        />
      ))}
    </div>
  ) : (
    <NoMoviesFound />
  );
}
