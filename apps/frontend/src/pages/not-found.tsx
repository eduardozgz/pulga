import { Button } from "@mui/material";
import { useTranslation } from "react-i18next";

import { useNavigate } from "~/lib/navigation";
import { routes } from "~/routes";

export default function NotFound() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <div className="flex h-dvh grow flex-col items-center justify-center">
      <h1 className="mb-4 text-4xl font-bold">{t("page.notFound.title")}</h1>
      <p className="text-center text-lg">{t("page.notFound.description")}</p>
      <div className="mt-4 flex gap-2">
        <Button
          variant="contained"
          color="primary"
          onClick={() => navigate(-1)}
        >
          {t("page.notFound.goBack")}
        </Button>
        <Button
          variant="contained"
          color="primary"
          onClick={() => navigate(routes.$path())}
        >
          {t("page.notFound.goHome")}
        </Button>
      </div>
    </div>
  );
}
