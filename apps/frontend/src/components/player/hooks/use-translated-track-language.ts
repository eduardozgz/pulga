import { useCallback } from "react";
import { useTranslation } from "react-i18next";

export const useTranslatedTrackLanguage = () => {
  const { t } = useTranslation();

  const getTranslatedTrackLanguage = useCallback(
    (language: string) => {
      const trackLangCodes = t("trackLangCodes", { returnObjects: true });

      for (const [key, value] of Object.entries(trackLangCodes)) {
        if (key.toLowerCase() === language.toLowerCase()) {
          return value;
        }
      }

      return language;
    },
    [t],
  );

  return getTranslatedTrackLanguage;
};
