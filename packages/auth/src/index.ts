/* eslint-disable @typescript-eslint/no-unsafe-argument */
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";

import { Permission } from "@app/common/permissions";
import { db } from "@app/db";
import logger from "@app/logger";
import { redis } from "@app/redis";

import { env } from "./env";

const authLogger = logger.child({ component: "better-auth" });

export const auth = betterAuth({
  appName: "PULGA",
  basePath: "/auth",
  secret: env.AUTH_SECRET,
  database: prismaAdapter(db, {
    provider: "mongodb",
  }),
  trustedOrigins: [
    new URL(env.FRONTEND_BASE_URL).origin,
    // Otherwise better-auth trusts the origin of its first request, not this one.
    new URL(env.BACKEND_BASE_URL).origin,
  ],
  socialProviders: {
    ...(env.OAUTH2_DISCORD_CLIENT_ID && env.OAUTH2_DISCORD_CLIENT_SECRET
      ? {
          discord: {
            clientId: env.OAUTH2_DISCORD_CLIENT_ID,
            clientSecret: env.OAUTH2_DISCORD_CLIENT_SECRET,
            redirectURI: `${env.BACKEND_BASE_URL}/auth/callback/discord`,
          },
        }
      : {}),
    ...(env.OAUTH2_GOOGLE_CLIENT_ID && env.OAUTH2_GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: env.OAUTH2_GOOGLE_CLIENT_ID,
            clientSecret: env.OAUTH2_GOOGLE_CLIENT_SECRET,
            redirectURI: `${env.BACKEND_BASE_URL}/auth/callback/google`,
          },
        }
      : {}),
  },
  advanced: {
    database: {
      generateId: false,
    },
  },
  user: {
    additionalFields: {
      permissions: {
        type: "number",
        required: true,
        defaultValue: 0,
        input: false, // don't allow user to set permissions
      },
    },
  },
  secondaryStorage: {
    get: async (key) => {
      return await redis.get(key);
    },
    set: async (key, value, ttl) => {
      if (ttl) await redis.set(key, value, "EX", ttl);
      else await redis.set(key, value);
    },
    delete: async (key) => {
      await redis.del(key);
    },
  },
  session: {
    cookieCache: {
      enabled: false,
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const appSettings = await db.appSettings.findFirst();

          return {
            data: {
              ...user,
              permissions: appSettings?.userAutoActivationEnabled
                ? ((user.permissions as number | null) ?? 0) | Permission.BASIC
                : (user.permissions as number | null),
            },
          };
        },
      },
    },
  },
  logger: {
    disabled: false,
    disableColors: true,
    level: "debug",
    log(level, message, ...args) {
      switch (level) {
        case "error":
          authLogger.error(message, ...args);
          break;
        case "warn":
          authLogger.warn(message, ...args);
          break;
        case "info":
          authLogger.info(message, ...args);
          break;
        case "debug":
          authLogger.debug(message, ...args);
          break;
        default:
          authLogger.info(message, ...args);
          break;
      }
    },
  },
  disabledPaths: [""],
});

export const enabledSocialProviders = Object.keys(
  auth.options.socialProviders,
) as (keyof typeof auth.options.socialProviders)[];
