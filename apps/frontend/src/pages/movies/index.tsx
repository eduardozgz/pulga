import { useTranslation } from "react-i18next";

import PageBar from "~/components/PageBar";

export default function Movies() {
  const { t } = useTranslation();
  return <PageBar title={t("page.movies.title")}></PageBar>;
}
