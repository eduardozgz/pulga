import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import type { Room } from "@app/common/schemas/room";

import { api } from "~/lib/api";
import { useInfiniteScrollSection } from "~/lib/useInfiniteScrollSection";

const ROOM_CARD_HEIGHT = 340;

export function useRoomsSection() {
  const queryClient = useQueryClient();
  const { i18n } = useTranslation();
  const {
    items: rooms,
    isFetchingNextPage,
    setScrollContainerRef,
    setLastItemRef,
    endPadding,
  } = useInfiniteScrollSection({
    queryKey: api.rooms.getMany.queryKey,
    queryFn: api.rooms.getMany.queryFn,
    queryParams: {},
    scrollDirection: "vertical",
    itemSizeWithGap: ROOM_CARD_HEIGHT,
    loadMultiplier: 2,
    rootMarginForFirstLoad: ROOM_CARD_HEIGHT * 3,
  });

  const prefetchRoom = useCallback(
    (room: Room) => async () => {
      void queryClient.prefetchQuery(api.rooms.get.queryOptions(room.id));

      if (!room.movieId) return;

      const movie = await queryClient.fetchQuery(
        api.movies.get.queryOptions(room.movieId),
      );

      if (!movie.tmdbId) return;

      await queryClient.prefetchQuery(
        api.tmdb.getMovieDetails.queryOptions(movie.tmdbId, i18n.language),
      );
    },
    [queryClient, i18n.language],
  );

  return {
    setScrollContainerRef,
    setLastItemRef,
    rooms,
    isFetchingNextPage,
    prefetchRoom,
    endPadding,
  };
}
