import type { ReactNode } from "react";
import { useCallback, useState } from "react";
import { useLocalStorage } from "usehooks-ts";

import type { CaptionSettings } from "./caption-settings-context";
import {
  CaptionSettingsContext,
  defaultSettings,
} from "./caption-settings-context";

interface CaptionSettingsProviderProps {
  children: ReactNode;
}

export function CaptionSettingsProvider({
  children,
}: CaptionSettingsProviderProps) {
  const [settings, setSettings] = useLocalStorage<CaptionSettings>(
    "captionSettings",
    defaultSettings,
  );
  const [showPreview, setShowPreview] = useState(false);

  const updateSetting = useCallback(
    <K extends keyof CaptionSettings>(key: K, value: CaptionSettings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    [setSettings],
  );

  const resetSettings = useCallback(() => {
    setSettings(defaultSettings);
  }, [setSettings]);

  return (
    <CaptionSettingsContext.Provider
      value={{ settings, updateSetting, resetSettings, showPreview, setShowPreview }}
    >
      {children}
    </CaptionSettingsContext.Provider>
  );
}
