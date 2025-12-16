import { useTranslation } from "react-i18next";

import snoot17 from "~/assets/snoots/17.svg";

export default function NoMoviesFound() {
  const { t } = useTranslation();
  return (
    <div className="relative -my-6 flex h-[calc(100dvh-88px)] flex-col items-center justify-center overflow-hidden">
      <h1 className="mb-4 text-center text-4xl font-bold">
        {t("page.movies.search.noMoviesFound")}
      </h1>
      <p className="text-center text-lg">
        {t("page.movies.search.noMoviesFoundDescription")}
      </p>

      <img
        src={snoot17}
        alt=""
        className="absolute bottom-0 w-1/4 translate-y-1/3 opacity-5 invert"
      />
    </div>
  );
}
