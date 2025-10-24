import { Card, CardContent, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Navigate } from "react-router";

import LanguageSelector from "~/components/LanguageSelector";
import { env } from "~/env";
import { authClient } from "~/lib/auth";
import { routes } from "~/routes";
import LoginWithDiscord from "./providers/discord";

export default function Login() {
  const { t } = useTranslation();
  const { data: session } = authClient.useSession();

  if (session) {
    return <Navigate to={routes.$path()} />;
  }

  const getAbsoluteUrl = (path: string) => {
    if (typeof window !== "undefined") {
      return `${window.location.origin}${path}`;
    }

    return `${env.VITE_FRONTEND_BASE_URL}${path}`;
  };

  return (
    <div className="h-screen w-screen">
      <LanguageSelector className="absolute top-0 right-0 z-10 p-3 text-white" />
      <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-cover bg-center">
        <div className="absolute h-full w-full bg-cover bg-center"></div>
        <div className="absolute h-full w-full bg-cover bg-center"></div>
        <div className="absolute h-full w-full backdrop-blur-3xl"></div>
        <Card className="z-1 max-w-[450px] min-w-[400px]">
          <CardContent className="p-4">
            <Typography variant="h5" className="mb-3 text-center">
              {t("page.authentication.login.pleaseSignIn")}
            </Typography>
            <LoginWithDiscord
              label={t("page.authentication.login.signInWithDiscord")}
              onClick={() =>
                authClient.signIn.social({
                  provider: "discord",
                  callbackURL: getAbsoluteUrl(routes.$path()),
                })
              }
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
