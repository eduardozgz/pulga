import { useEffect } from "react";
import { useTranslation } from "react-i18next";

import { useBlockerId, useNavigationBlocker } from "./NavigationBlockerContext";

export function useConfirmOnLeave(
  shouldConfirm: boolean,
  message?: string,
  onBlocked?: () => void,
) {
  const { register, unregister } = useNavigationBlocker();
  const id = useBlockerId();
  const { t } = useTranslation();

  useEffect(() => {
    if (shouldConfirm) {
      register(id, message ?? t("common.confirmUnsavedChanges"), onBlocked);
    } else {
      unregister(id);
    }
    return () => {
      unregister(id);
    };
  }, [shouldConfirm, message, onBlocked, register, unregister, id, t]);
}
