import { useMemo, useRef } from "react";
import UploadIcon from "@mui/icons-material/Upload";
import { Button } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Outlet } from "react-router";

import { hasPermission, Permission } from "@app/common/permissions";

import type { UploadDialogRef } from "./upload/UploadDialog";
import PageBar from "~/components/PageBar";
import { api } from "~/lib/api";
import { useAssertedSession } from "~/lib/useAssertedSession";
import GenreSection from "./genre-section";
import NoGenreSection from "./nogenre-section";
import RecentlyPublishedSection from "./recently-published-section";
import UnpublishedSection from "./unpublished-section";
import UploadDialog from "./upload/UploadDialog";
import UploadingSection from "./uploading-section";

export default function Movies() {
  const { t, i18n } = useTranslation();
  const uploadDialogRef = useRef<UploadDialogRef>(null);
  const session = useAssertedSession();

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

  return (
    <>
      <PageBar title={t("page.movies.title")}>
        <div className="flex-1" />
        {hasPermission(session.user.permissions, Permission.UPLOADER) && (
          <Button
            variant="contained"
            startIcon={<UploadIcon />}
            onClick={() => uploadDialogRef.current?.open()}
          >
            {t("page.movies.uploadButtonLabel")}
          </Button>
        )}
      </PageBar>
      <div className="flex flex-col gap-9 p-6 px-0">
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
      </div>
      <UploadDialog ref={uploadDialogRef} />
      <Outlet />
    </>
  );
}
