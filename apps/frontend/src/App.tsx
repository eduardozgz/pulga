import GlobalStyles from "@mui/material/GlobalStyles";
import { StyledEngineProvider } from "@mui/material/styles";
import { QueryClientProvider } from "@tanstack/react-query";
import { SnackbarProvider } from "notistack";
import { CookiesProvider } from "react-cookie";

import GatewayProvider from "./lib/gateway/gateway-provider";
import { I18nProvider } from "./lib/i18n/provider";
import { queryClient } from "./lib/react-query";
import { LocalizedThemeProvider } from "./lib/theme";
import UploadManagerProvider from "./pages/movies/upload/upload-manager-provider";
import Router from "./router";

export default function App() {
  return (
    <CookiesProvider>
      <I18nProvider>
        <QueryClientProvider client={queryClient}>
          <StyledEngineProvider enableCssLayer>
            <GlobalStyles styles="@layer theme, base, mui, components, utilities;" />
            <LocalizedThemeProvider>
              <SnackbarProvider
                maxSnack={3}
                anchorOrigin={{ horizontal: "center", vertical: "bottom" }}
              >
                <UploadManagerProvider>
                  <GatewayProvider>
                    <Router />
                  </GatewayProvider>
                </UploadManagerProvider>
              </SnackbarProvider>
            </LocalizedThemeProvider>
          </StyledEngineProvider>
        </QueryClientProvider>
      </I18nProvider>
    </CookiesProvider>
  );
}
