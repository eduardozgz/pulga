import i18next from "i18next";
import { enqueueSnackbar } from "notistack";

import { attemptErrorTranslation } from "./attemptErrorTranslation";

export function showError(error: unknown) {
  if (error instanceof Error) {
    enqueueSnackbar(attemptErrorTranslation(i18next.t, error.message), {
      variant: "error",
    });
  }
}
