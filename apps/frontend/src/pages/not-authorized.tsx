import { Button } from "@mui/material";
import { useTranslation } from "react-i18next";

import snoot25 from "~/assets/snoots/25.svg";
import { useNavigate } from "~/lib/navigation";
import { routes } from "~/routes";

export default function NotAuthorized() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <div className="relative flex min-h-screen grow flex-col items-center justify-center">
      <div className="absolute right-0 bottom-0 left-0 flex justify-center overflow-clip">
        <img
          src={snoot25}
          alt=""
          className="w-1/4 translate-y-1/3 opacity-5 invert"
        />
      </div>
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
