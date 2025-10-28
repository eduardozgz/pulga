import type { UserUpdate } from "@app/common/schemas/user.schema";
import {
  activeSessionSchema,
  tokenDataSchema,
} from "@app/common/schemas/session.schema";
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
        await this.updateToken(session.token, userData);
      }),
    );
  }

  private static async updateToken(token: string, userData: UserUpdate) {
    const rawTokenData = await redis.get(token);
    if (!rawTokenData) throw new Error("Token not found");

    const tokenData = tokenDataSchema.parse(JSON.parse(rawTokenData));

    tokenData.user = {
      ...tokenData.user,
      ...userData,
      updatedAt: new Date(),
    };

    await redis.set(token, JSON.stringify(tokenData));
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
