import { useEffect } from "react";
import { Card, CardContent, Stack, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useTypedSearchParams } from "react-router-typesafe-routes";

import LanguageSelector from "~/components/LanguageSelector";
import { env } from "~/env";
import { api } from "~/lib/api";
import { authClient } from "~/lib/auth";
import { routes } from "~/routes";
import LoginWithDiscord from "./providers/discord";
import LoginWithGoogle from "./providers/google";

const SERVER_RETRY_MS = 3000;

// Only addresses of PULGA: any other one would make this page an open redirect.
const isPulgaAddress = (address: string) => {
  if (!URL.canParse(address)) return false;

  const { href } = new URL(address);
  return [document.baseURI, new URL(`${env.BACKEND_BASE_URL}/`).href].some(
    (base) => href.startsWith(base),
  );
};

export default function Login() {
  const { t } = useTranslation();
  const { data: session } = authClient.useSession();
  const [{ redirectTo }] = useTypedSearchParams(routes.login);
  const { data: providers, isError } = useQuery({
    ...api.auth.getAuthProviders.queryOptions(),
    retry: false,
    refetchInterval: (query) =>
      query.state.status === "error" ? SERVER_RETRY_MS : false,
    meta: { handledErrors: ["UNKNOWN_ERROR"] },
  });

  // Relative to the <base> tag of index.html, which has the path
  const homeUrl = new URL(routes.$path({ relative: true }), document.baseURI)
    .href;
  const callbackURL =
    redirectTo && isPulgaAddress(redirectTo) ? redirectTo : homeUrl;

  useEffect(() => {
    if (!session) return;

    window.location.replace(callbackURL);
  }, [session, callbackURL]);

  if (session) {
    return null;
  }

  return (
    <div className="h-lvh w-screen">
      <LanguageSelector className="absolute top-0 right-0 z-10 p-3 text-white" />
      <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-cover bg-center">
        <div className="absolute h-full w-full bg-[url('/img/chay-garcia-877205-291002.webp')] bg-center bg-repeat-x"></div>
        <div className="absolute h-full w-full bg-black/10"></div>
        <Card className="z-1 max-w-[800px] min-w-[400px] bg-background-paper/50 backdrop-blur-2xl">
          <CardContent className="p-10">
            <Typography variant="h5" className="mb-6 text-center">
              {t("page.authentication.login.pleaseSignIn")}
            </Typography>
            <Stack direction="column" spacing={2} className="w-full">
              {isError && !providers && (
                <Typography className="text-center">
                  {t("page.authentication.serverUnavailable")}
                </Typography>
              )}
              {providers?.includes("discord") && (
                <LoginWithDiscord
                  label={t("page.authentication.login.signInWithDiscord")}
                  onClick={() =>
                    authClient.signIn.social({
                      provider: "discord",
                      callbackURL,
                    })
                  }
                />
              )}
              {providers?.includes("google") && (
                <LoginWithGoogle
                  label={t("page.authentication.login.signInWithGoogle")}
                  onClick={() =>
                    authClient.signIn.social({
                      provider: "google",
                      callbackURL,
                    })
                  }
                />
              )}
            </Stack>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
