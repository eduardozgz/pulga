import { Button } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";

import { routes } from "~/routes";

export default function NotAuthorized() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center">
      <h1 className="mb-4 text-4xl font-bold">
        {t("page.notAuthorized.title")}
      </h1>
      <p className="text-center text-lg">
        {t("page.notAuthorized.description")}
      </p>
      <div className="mt-4 flex gap-2">
        <Button
          variant="contained"
          color="primary"
          onClick={() => navigate(-3)}
        >
          {t("page.notAuthorized.goBack")}
        </Button>
        <Button
          variant="contained"
          color="primary"
          onClick={() => navigate(routes.$path())}
        >
          {t("page.notAuthorized.goHome")}
        </Button>
      </div>
    </div>
  );
}
