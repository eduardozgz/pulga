import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";

import type { QueryKey } from "@tanstack/react-query";

import { useIntersectionObserver } from "~/lib/useIntersectionObserver";

interface UseInfiniteScrollSectionOptions<TData, TQueryParams> {
  /**
   * Function to build the query key
   */
  queryKey: (params: TQueryParams) => QueryKey;

  /**
   * Function to fetch data for a page
   */
  queryFn: (
    params: TQueryParams & { skip: number; limit: number },
  ) => Promise<TData[]>;

  /**
   * Base query parameters (filters, sorting, etc.)
   */
  queryParams: TQueryParams;

  /**
   * Scroll direction
   * - horizontal: Items scroll left-to-right (calculates page size by container width)
   * - vertical: Items scroll top-to-bottom (calculates page size by container/viewport height)
   */
  scrollDirection: "horizontal" | "vertical";

  /**
   * Item size + gap in pixels (for calculating page size)
   * For horizontal: item width + horizontal gap
   * For vertical: item height + vertical gap
   */
  itemSizeWithGap: number;

  /**
   * Load multiplier - how many times the visible items to load
   * Example: 2 means load 2 what fits on screen (visible + 1x buffer)
   * Higher values = smoother scrolling but more data loaded
   * @default 2
   */
  loadMultiplier?: number;

  /**
   * Root margin for intersection observer for first load
   */
  rootMarginForFirstLoad?: number;
}

export function useInfiniteScrollSection<
  TData,
  TQueryParams = Record<string, unknown>,
>({
  queryKey,
  queryFn,
  queryParams,
  scrollDirection,
  itemSizeWithGap,
  loadMultiplier = 2,
  rootMarginForFirstLoad = 0,
}: UseInfiniteScrollSectionOptions<TData, TQueryParams>) {
  const [containerSize, setContainerSize] = useState(0);
  const [scrollContainerRef, setScrollContainerRef] =
    useState<HTMLElement | null>(null);

  // Calculate page size based on container size, get at least 8 items
  const pageSize = Math.max(
    Math.floor(containerSize / itemSizeWithGap) * loadMultiplier,
    8,
  );

  const {
    ref: setIntersectionScrollContainerRef,
    isIntersecting: isScrollContainerIntersecting,
  } = useIntersectionObserver({
    rootMargin: `${rootMarginForFirstLoad}px`,
    freezeOnceVisible: true,
  });

  const { ref: setLastItemRef, isIntersecting: isLastItemIntersecting } =
    useIntersectionObserver({
      scrollMargin: `${itemSizeWithGap * loadMultiplier}px`,
      freezeOnceVisible: false,
    });

  const {
    data: queryData,
    fetchNextPage,
    hasNextPage,
    isFetching,
    isFetchNextPageError,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: queryKey(queryParams),
    queryFn: ({ pageParam }) =>
      queryFn({
        ...queryParams,
        skip: pageParam.skip,
        limit: pageParam.limit,
      }),
    initialPageParam: { skip: 0, limit: pageSize },
    getNextPageParam: (lastPage, allPages, lastPageParam) => {
      // If we got fewer items than we requested, we've reached the end
      if (lastPage.length < lastPageParam.limit) {
        return undefined;
      }

      // Otherwise, fetch the next page with the current pageSize
      const totalFetched = allPages.flat().length;
      return { skip: totalFetched, limit: pageSize };
    },
    enabled: isScrollContainerIntersecting,
  });

  // A failed page keeps hasNextPage true. After a failure, try again only
  // when the last item comes into view again or a refetch succeeds.
  const triedWhileVisibleRef = useRef(false);

  // By default fetchNextPage cancels a running refetch, and the fresh pages
  // are lost. So wait for the refetch and never cancel it.
  useEffect(() => {
    if (!isLastItemIntersecting) {
      triedWhileVisibleRef.current = false;
      return;
    }
    if (!hasNextPage || isFetching) return;
    if (isFetchNextPageError && triedWhileVisibleRef.current) return;

    triedWhileVisibleRef.current = true;
    void fetchNextPage({ cancelRefetch: false });
  }, [
    isLastItemIntersecting,
    hasNextPage,
    isFetching,
    isFetchNextPageError,
    fetchNextPage,
  ]);

  const items = useMemo(() => queryData?.pages.flat() ?? [], [queryData]);

  useEffect(() => {
    if (!scrollContainerRef) return;

    // Measure the appropriate dimension based on scroll direction
    const measure = () => {
      if (scrollDirection === "horizontal") {
        setContainerSize(scrollContainerRef.offsetWidth);
      } else {
        // For vertical scrolling, use window height or container height
        setContainerSize(scrollContainerRef.offsetHeight);
      }
    };

    // Initial measurement
    measure();

    // Observe resize
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(scrollContainerRef);

    return () => {
      resizeObserver.disconnect();
    };
  }, [scrollDirection, scrollContainerRef]);

  // Automatically fetch next page when intersecting
  useEffect(() => {
    if (isScrollContainerIntersecting) {
      void fetchNextPage({ cancelRefetch: false });
    }
  }, [isScrollContainerIntersecting, fetchNextPage]);

  const setScrollContainerRefs = useCallback(
    (node: HTMLElement | null) => {
      setScrollContainerRef(node);
      setIntersectionScrollContainerRef(node);
    },
    [setScrollContainerRef, setIntersectionScrollContainerRef],
  );

  // Calculate padding to prevent momentum scroll from hitting the absolute end
  // This creates a buffer zone that allows smooth scrolling while fetching
  const endPadding = hasNextPage ? itemSizeWithGap * loadMultiplier * 10 : 0;

  return {
    setScrollContainerRef: setScrollContainerRefs,
    setLastItemRef: setLastItemRef,
    items,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isScrollContainerIntersecting,
    endPadding,
  };
}
