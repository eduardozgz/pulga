import { createContext, useContext } from "react";

export interface CaptionSettings {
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

export interface CaptionSettingsContextValue {
  settings: CaptionSettings;
  updateSetting: <K extends keyof CaptionSettings>(
    key: K,
    value: CaptionSettings[K],
  ) => void;
  resetSettings: () => void;
  showPreview: boolean;
  setShowPreview: (show: boolean) => void;
}

export const defaultSettings: CaptionSettings = {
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

export const CaptionSettingsContext =
  createContext<CaptionSettingsContextValue | null>(null);

export const useCaptionSettings = () => {
  const context = useContext(CaptionSettingsContext);
  if (!context) {
    throw new Error(
      "useCaptionSettings must be used within a CaptionSettingsProvider",
    );
  }
  return context;
};
