import { Card, CardContent, Stack, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Navigate } from "react-router";

import LanguageSelector from "~/components/LanguageSelector";
import { api } from "~/lib/api";
import { authClient } from "~/lib/auth";
import { routes } from "~/routes";
import LoginWithDiscord from "./providers/discord";
import LoginWithGoogle from "./providers/google";

const SERVER_RETRY_MS = 3000;

export default function Login() {
  const { t } = useTranslation();
  const { data: session } = authClient.useSession();
  const { data: providers, isError } = useQuery({
    ...api.auth.getAuthProviders.queryOptions(),
    retry: false,
    refetchInterval: (query) =>
      query.state.status === "error" ? SERVER_RETRY_MS : false,
    meta: { handledErrors: ["UNKNOWN_ERROR"] },
  });

  if (session) {
    return <Navigate to={routes.$path()} />;
  }

  // Relative to the <base> tag of index.html, which has the path
  const getAbsoluteUrl = (path: string) => new URL(path, document.baseURI).href;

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
                      callbackURL: getAbsoluteUrl(
                        routes.$path({ relative: true }),
                      ),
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
                      callbackURL: getAbsoluteUrl(
                        routes.$path({ relative: true }),
                      ),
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
