import { useTranslation } from "react-i18next";

import PageBar from "~/components/PageBar";

export default function MovieEdit() {
  const { t } = useTranslation();

  return (
    <>
      <PageBar title={t("page.movies.edit.title")} />
    </>
  );
}
