import { enqueueSnackbar } from "notistack";
import { useTranslation } from "react-i18next";

import { attemptErrorTranslation } from "./attemptErrorTranslation";

export function useShowError() {
  const { t } = useTranslation();

  return (error: unknown) => {
    if (error instanceof Error) {
      enqueueSnackbar(attemptErrorTranslation(t, error.message), {
        variant: "error",
      });
    }
  };
}
