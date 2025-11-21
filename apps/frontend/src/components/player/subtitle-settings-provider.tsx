import type { ReactNode } from "react";
import { useCallback, useState } from "react";
import { useLocalStorage } from "usehooks-ts";

import type { SubtitleSettings } from "./subtitle-settings-context";
import {
  defaultSettings,
  SubtitleSettingsContext,
} from "./subtitle-settings-context";

interface SubtitleSettingsProviderProps {
  children: ReactNode;
}

export function SubtitleSettingsProvider({
  children,
}: SubtitleSettingsProviderProps) {
  const [settings, setSettings] = useLocalStorage<SubtitleSettings>(
    "subtitleSettings",
    defaultSettings,
  );
  const [showPreview, setShowPreview] = useState(false);

  const updateSetting = useCallback(
    <K extends keyof SubtitleSettings>(key: K, value: SubtitleSettings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    [setSettings],
  );

  const resetSettings = useCallback(() => {
    setSettings(defaultSettings);
  }, [setSettings]);

  return (
    <SubtitleSettingsContext.Provider
      value={{
        settings,
        updateSetting,
        resetSettings,
        showPreview,
        setShowPreview,
      }}
    >
      {children}
    </SubtitleSettingsContext.Provider>
  );
}
