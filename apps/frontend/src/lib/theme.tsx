import React from "react";
import * as locales from "@mui/material/locale";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { useTranslation } from "react-i18next";

import type { LinkProps } from "@mui/material/Link";

import type { languages } from "./i18n";
import { LinkBehavior } from "./mui-rr";

const localeMap = {
  "en-US": locales.enUS,
  "es-ES": locales.esES,
} as const satisfies Record<
  (typeof languages)[number],
  (typeof locales)[keyof typeof locales]
>;

const themeWithLocale = (locale: (typeof languages)[number]) =>
  createTheme(
    {
      cssVariables: true,
      palette: {
        primary: {
          main: "#00B3B3",
        },
        secondary: {
          main: "#FF7F50",
        },
        mode: "dark",
      },
      components: {
        MuiLink: {
          defaultProps: {
            component: LinkBehavior,
          } as LinkProps,
        },
        MuiButtonBase: {
          defaultProps: {
            LinkComponent: LinkBehavior,
          },
        },
        MuiListItemButton: {
          defaultProps: {
            LinkComponent: LinkBehavior,
          },
        },
      },
    },
    localeMap[locale],
  );

export const LocalizedThemeProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const { i18n } = useTranslation();
  const locale = i18n.language as (typeof languages)[number];
  return (
    <ThemeProvider theme={themeWithLocale(locale)}>{children}</ThemeProvider>
  );
};
