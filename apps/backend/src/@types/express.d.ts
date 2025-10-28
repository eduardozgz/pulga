import type { auth } from "@app/auth";

declare global {
  namespace Express {
    interface Request {
      session: NonNullable<
        Awaited<ReturnType<(typeof auth)["api"]["getSession"]>>
      > | null;
    }
  }
}
