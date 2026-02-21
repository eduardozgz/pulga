import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { api } from "./api";

type MovieData =
  | {
      year: number | null;
      tmdbGenresIds: number[] | null;
    }
  | undefined;

export const useMovieTags = (movie: MovieData) => {
  const { i18n } = useTranslation();
  const { data: tmdbGenres } = useQuery({
    ...api.tmdb.getGenres.queryOptions(i18n.language),
  });

  return useMemo(
    () =>
      [
        movie?.year ? movie.year.toString() : null,
        ...(
          tmdbGenres?.filter((genre) =>
            movie?.tmdbGenresIds?.includes(genre.id),
          ) ?? []
        ).map((genre) => genre.name),
      ]
        .filter((tag) => tag !== null)
        .join(" • "),

    [movie, tmdbGenres],
  );
};
