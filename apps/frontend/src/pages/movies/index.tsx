import { useRef } from "react";
import UploadIcon from "@mui/icons-material/Upload";
import { Button } from "@mui/material";
import { useTranslation } from "react-i18next";

import { hasPermission, Permission } from "@app/common/permissions";

import type { UploadDialogRef } from "./upload/UploadDialog";
import PageBar from "~/components/PageBar";
import { useAssertedSession } from "~/lib/useAssertedSession";
import UnpublishedSection from "./unpublished-section";
import UploadDialog from "./upload/UploadDialog";
import UploadingSection from "./uploading-section";

export default function Movies() {
  const { t } = useTranslation();
  const uploadDialogRef = useRef<UploadDialogRef>(null);
  const session = useAssertedSession();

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
        {hasPermission(session.user.permissions, Permission.PROCESSOR) && (
          <UnpublishedSection />
        )}
      </div>
      <UploadDialog ref={uploadDialogRef} />
    </>
  );
}
