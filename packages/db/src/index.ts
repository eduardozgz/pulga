import baseLogger from "@app/logger";

import { Prisma, PrismaClient } from "../prisma/generated/client";
import { env } from "./env";

const logger = baseLogger.child({
  component: "db",
});

const createPrismaClient = () => {
  const db = new PrismaClient({
    log: (["error", "warn", "info", "query"] as const).map((level) => ({
      emit: "event",
      level: level,
    })),
    errorFormat: "minimal",
  });

  db.$on("error", (e) => {
    logger.error(e.message);
  });

  db.$on("warn", (e) => {
    logger.warn(e.message);
  });

  db.$on("info", (e) => {
    logger.info(e.message);
  });

  db.$on("query", (e) => {
    logger.debug(e.query);
  });

  return db;
};

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
};

export const db = globalForPrisma.prisma ?? createPrismaClient();

if (env.NODE_ENV !== "production") globalForPrisma.prisma = db;

export class NotFoundError extends Error {}
export class ConflictError extends Error {}

export const handleDBError = (error: unknown) => {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    throw error;
  }

  switch (error.code) {
    case "P2025":
      throw new NotFoundError();

    case "P2002":
      throw new ConflictError();

    default:
      throw error;
  }
};

export * from "../prisma/generated/client";
