import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";

import { db } from "@app/db";
import { redis } from "@app/redis";

import { env } from "./env";

export const auth = betterAuth({
  baseURL: env.BACKEND_BASE_URL,
  database: prismaAdapter(db, {
    provider: "mongodb",
  }),
  trustedOrigins: [env.FRONTEND_BASE_URL],
  socialProviders: {
    discord: {
      clientId: env.OAUTH2_DISCORD_CLIENT_ID,
      clientSecret: env.OAUTH2_DISCORD_CLIENT_SECRET,
      redirectURI: `${env.BACKEND_BASE_URL}/api/auth/callback/discord`,
    },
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
});
