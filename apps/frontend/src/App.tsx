import GlobalStyles from "@mui/material/GlobalStyles";
import { StyledEngineProvider } from "@mui/material/styles";
import { SnackbarProvider } from "notistack";
import { CookiesProvider } from "react-cookie";

import { I18nProvider } from "./lib/i18n/provider";
import { LocalizedThemeProvider } from "./lib/theme";
import Router from "./router";

export default function App() {
  return (
    <CookiesProvider>
      <I18nProvider>
        <StyledEngineProvider enableCssLayer>
          <GlobalStyles styles="@layer theme, base, mui, components, utilities;" />
          <LocalizedThemeProvider>
            <SnackbarProvider
              maxSnack={3}
              anchorOrigin={{ horizontal: "center", vertical: "bottom" }}
            >
              <Router />
            </SnackbarProvider>
          </LocalizedThemeProvider>
        </StyledEngineProvider>
      </I18nProvider>
    </CookiesProvider>
  );
}
