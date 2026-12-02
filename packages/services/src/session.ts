import type { ActiveSession } from "@app/common/schemas/session";
import type { UserUpdate } from "@app/common/schemas/user";
import {
  activeSessionSchema,
  tokenDataSchema,
} from "@app/common/schemas/session";
import { redis } from "@app/redis";

export class SessionService {
  static async getActiveSessions(userId: string) {
    return await redis
      .get(`active-sessions-${userId}`)
      .then((sessions) =>
        activeSessionSchema.array().parse(JSON.parse(sessions ?? "[]")),
      );
  }

  static async updateTokens(userId: string, userData: UserUpdate) {
    const sessions = await this.getActiveSessions(userId);
    await Promise.all(
      sessions.map(async (session) => {
        await this.updateToken(session, userData);
      }),
    );
  }

  private static async updateToken(
    { token, expiresAt }: ActiveSession,
    userData: UserUpdate,
  ) {
    const rawTokenData = await redis.get(token);
    // The session expired or was signed out. There is nothing to update.
    if (!rawTokenData) return;

    const tokenData = tokenDataSchema.parse(JSON.parse(rawTokenData));

    tokenData.user = {
      ...tokenData.user,
      ...userData,
      updatedAt: new Date(),
    };

    // Older rewrites dropped session.expiresAt.
    // The active session list still has a date.
    tokenData.session.expiresAt ??= expiresAt;
    const ttl = Math.floor(
      (tokenData.session.expiresAt.getTime() - Date.now()) / 1000,
    );
    if (ttl <= 0) {
      await redis.del(token);
      return;
    }

    // XX: do not bring back a session that was signed out after the get.
    await redis.set(token, JSON.stringify(tokenData), "EX", ttl, "XX");
  }

  static async deleteTokens(userId: string) {
    const sessions = await this.getActiveSessions(userId);
    await Promise.all(
      sessions.map(async (session) => {
        await this.deleteToken(session.token);
      }),
    );
  }

  static async deleteToken(token: string) {
    await redis.del(token);
  }
}
