import { createContext, useContext } from "react";

export interface SubtitleSettings {
  // Background
  backgroundColor: string;
  backgroundOpacity: number;

  // Text
  textColor: string;
  textSize: number; // in rem
  textFont: string;
  textShadow: boolean;

  // Shadow properties
  shadowColor: string;
  shadowBlur: number;

  // Border properties
  borderColor: string;
  borderWidth: number; // in px
}

export interface SubtitleSettingsContextValue {
  settings: SubtitleSettings;
  updateSetting: <K extends keyof SubtitleSettings>(
    key: K,
    value: SubtitleSettings[K],
  ) => void;
  resetSettings: () => void;
  showPreview: boolean;
  setShowPreview: (show: boolean) => void;
}

export const defaultSettings: SubtitleSettings = {
  backgroundColor: "#000000",
  backgroundOpacity: 0.8,
  textColor: "#ffffff",
  textSize: 1.2,
  textFont: "inherit",
  textShadow: true,
  shadowColor: "#000000",
  shadowBlur: 4,
  borderColor: "#000000",
  borderWidth: 0,
};

export const SubtitleSettingsContext =
  createContext<SubtitleSettingsContextValue | null>(null);

export const useSubtitleSettings = () => {
  const context = useContext(SubtitleSettingsContext);
  if (!context) {
    throw new Error(
      "useSubtitleSettings must be used within a SubtitleSettingsProvider",
    );
  }
  return context;
};
