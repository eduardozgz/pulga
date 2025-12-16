import { useRef } from "react";
import { useTranslation } from "react-i18next";

import type { UploadDialogRef } from "./upload/UploadDialog";
import PosterUploading from "./components/PosterUploading";
import Section from "./components/Section";
import { useUploadManager } from "./upload/upload-manager";
import UploadDialog from "./upload/UploadDialog";

export default function UploadingSection() {
  const { t } = useTranslation();
  const { uploads } = useUploadManager();
  const uploadDialogRef = useRef<UploadDialogRef>(null);

  if (uploads.length === 0) {
    return null;
  }

  return (
    <Section title={t("page.movies.sections.uploading")}>
      {uploads.map((upload) => (
        <PosterUploading
          key={`uploading-section-upload-${upload.localId}`}
          {...upload}
          onClick={() => uploadDialogRef.current?.open(upload)}
        />
      ))}

      <UploadDialog ref={uploadDialogRef} />
    </Section>
  );
}
