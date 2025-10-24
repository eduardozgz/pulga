import { useTranslation } from "react-i18next";

import PageBar from "~/components/PageBar";

export default function Rooms() {
  const { t } = useTranslation();
  return <PageBar title={t("page.rooms.title")}></PageBar>;
}
