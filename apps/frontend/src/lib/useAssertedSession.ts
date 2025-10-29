import { authClient } from "./auth";

export const useAssertedSession = () => {
  const { data: session } = authClient.useSession();

  if (!session) {
    throw new Error("Unexpectedly missing session");
  }

  return session;
};
