import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useTypedParams } from "react-router-typesafe-routes";

import LoadingScreen from "~/components/LoadingScreen";
import PageBar from "~/components/PageBar";
import Player from "~/components/player";
import { api, rawApi } from "~/lib/api";
import { showError } from "~/lib/showError";
import { routes } from "~/routes";

export default function WatchMovie() {
  const { id } = useTypedParams(routes.movies.watch);
  const { t, i18n } = useTranslation();

  const [playing, setPlaying] = useState(false);
  const [timestamp, setTimestamp] = useState(0);

  // Get movie data
  const movieQuery = useQuery({
    ...api.movies.get.queryOptions(id),
    enabled: !!id,
  });
  const movie = movieQuery.data;

  // Get TMDB details for movie title if available
  const tmdbQuery = useQuery({
    ...api.tmdb.getMovieDetails.queryOptions(movie?.tmdbId ?? 0, i18n.language),
    enabled: !!movie?.tmdbId,
  });

  // Get transcodings for the movie
  const transcodingsQuery = useQuery({
    ...api.transcoding.get.queryOptions(id),
    enabled: !!id,
  });

  // Generate HLS URL
  const hlsUrl = useMemo(() => {
    if (!id || !transcodingsQuery.data) return null;

    // Get ready transcodings
    const readyTranscodings = transcodingsQuery.data.filter((t) => t.ready);

    if (readyTranscodings.length === 0) return null;

    return rawApi.movies.generatePlaylistUrl(
      id,
      readyTranscodings.map((t) => t.id),
    );
  }, [id, transcodingsQuery.data]);

  // Handle video ended
  const handleEnded = useCallback(() => {
    setPlaying(false);
    setTimestamp(0);
  }, []);

  // Handle errors
  const handleError = useCallback((error: Error) => {
    console.error("HLS Player error:", error);
    showError(error);
  }, []);

  // Get display title
  const displayTitle = useMemo(() => {
    if (tmdbQuery.data?.title) {
      return tmdbQuery.data.title;
    }
    if (movie?.altTitle) {
      return movie.altTitle;
    }
    return t("page.movies.watch.title") as string;
  }, [movie, tmdbQuery.data, t]);

  // Show loading state
  if (!movie || !transcodingsQuery.data) {
    return (
      <>
        <PageBar title={t("page.movies.watch.loading")} />
        <LoadingScreen />
      </>
    );
  }

  // Show error if no transcodings are ready
  if (!hlsUrl) {
    return (
      <>
        <PageBar title={displayTitle} />
        <div className="flex h-[calc(100dvh-88px)] items-center justify-center">
          <p className="p-10 text-lg text-gray-400">
            {t("page.movies.watch.noTranscodings")}
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <PageBar title={displayTitle} />
      <div className="flex h-[calc(100dvh-88px)] grow">
        <Player
          className="grow"
          src={hlsUrl}
          timestamp={timestamp}
          playing={playing}
          onPlayingChange={setPlaying}
          onTimestampChange={setTimestamp}
          onEnded={handleEnded}
          onError={handleError}
        />
      </div>
    </>
  );
}
