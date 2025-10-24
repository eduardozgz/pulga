import { Button, Card, CardContent, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Navigate } from "react-router";

import LanguageSelector from "~/components/LanguageSelector";
import { env } from "~/env";
import { authClient } from "~/lib/auth";
import { routes } from "~/routes";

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
        <div className="absolute h-full w-full bg-primary/70 bg-cover bg-center"></div>
        <div className="absolute h-full w-full backdrop-blur-3xl"></div>
        <Card className="z-1 max-w-[450px] min-w-[400px]">
          <CardContent className="p-4">
            <Typography variant="h5" className="mb-3 text-center">
              {t("page.authentication.login.pleaseSignIn")}
            </Typography>
            <Button
              variant="contained"
              fullWidth
              onClick={() =>
                authClient.signIn.social({
                  provider: "discord",
                  callbackURL: getAbsoluteUrl(routes.$path()),
                })
              }
              sx={{
                backgroundColor: "#5865F2",
                "&:hover": {
                  backgroundColor: "#4752C4",
                },
                textTransform: "none",
                padding: "12px",
                fontSize: "16px",
                fontWeight: 600,
              }}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="currentColor"
                style={{ marginRight: "12px" }}
              >
                <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515a.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0a12.64 12.64 0 0 0-.617-1.25a.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057a19.9 19.9 0 0 0 5.993 3.03a.078.078 0 0 0 .084-.028a14.09 14.09 0 0 0 1.226-1.994a.076.076 0 0 0-.041-.106a13.107 13.107 0 0 1-1.872-.892a.077.077 0 0 1-.008-.128a10.2 10.2 0 0 0 .372-.292a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127a12.299 12.299 0 0 1-1.873.892a.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028a19.839 19.839 0 0 0 6.002-3.03a.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419c0-1.333.956-2.419 2.157-2.419c1.21 0 2.176 1.096 2.157 2.42c0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419c0-1.333.955-2.419 2.157-2.419c1.21 0 2.176 1.096 2.157 2.42c0 1.333-.946 2.418-2.157 2.418z" />
              </svg>
              {t("page.authentication.login.signInWithDiscord")}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
