import { useTranslation } from "react-i18next";

import PageBar from "~/components/PageBar";

export default function Users() {
  const { t } = useTranslation();
  return <PageBar title={t("page.users.title")}></PageBar>;
}
