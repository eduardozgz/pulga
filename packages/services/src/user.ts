import { randomBytes, timingSafeEqual } from "node:crypto";

import type { PaginatedResponse } from "@app/common/schemas/pagination";
import type { UserUpdate } from "@app/common/schemas/user";
import type { User } from "@app/db/client";
import { KnownError } from "@app/common/errors";
import { Permission } from "@app/common/permissions";
import { userSchema } from "@app/common/schemas/user";
import { db } from "@app/db";
import { redis } from "@app/redis";

import { SessionService } from "./session";

export class UserService {
  static async getMany(
    page = 0,
    limit = 10,
    search?: string,
  ): Promise<PaginatedResponse<NonNullable<User>>> {
    const skip = page * limit;

    const where = search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" as const } },
            { email: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {};

    const [data, total] = await Promise.all([
      db.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),

      db.user.count({ where }),
    ]);

    return {
      data: data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  static async get(id: string): Promise<NonNullable<User>> {
    return db.user.findUniqueOrThrow({ where: { id } });
  }

  static async update(id: string, data: UserUpdate) {
    const [user] = await Promise.all([
      db.user.update({ where: { id }, data }),
      SessionService.updateTokens(id, data),
    ]);

    return user;
  }

  static async delete(id: string) {
    await Promise.all([
      db.user.delete({ where: { id } }),
      SessionService.deleteTokens(id),
    ]);
  }

  static async getManyByIds(
    ids: string[],
  ): Promise<{ id: string; name: string }[]> {
    return await db.user.findMany({ where: { id: { in: ids } } });
  }

  private static async adminExists() {
    const result = await db.$runCommandRaw({
      count: "user",
      query: { permissions: { $bitsAllSet: Permission.ADMIN } },
      limit: 1,
    });

    return result.n !== 0;
  }

  static async prepareAdminClaimToken() {
    if (await this.adminExists()) {
      await redis.del(userSchema.redis.keys.adminClaimToken());
      return null;
    }

    // NX keeps the token that another replica or an earlier start created.
    await redis.set(
      userSchema.redis.keys.adminClaimToken(),
      randomBytes(32).toString("base64url"),
      "NX",
    );
    return await redis.get(userSchema.redis.keys.adminClaimToken());
  }

  static async claimAdmin(userId: string, token: string) {
    const claimToken = Buffer.from(
      (await redis.get(userSchema.redis.keys.adminClaimToken())) ?? "",
    );
    const givenToken = Buffer.from(token);
    const isClaimToken =
      claimToken.length > 0 &&
      claimToken.length === givenToken.length &&
      timingSafeEqual(claimToken, givenToken);
    if (!isClaimToken) throw new KnownError("FORBIDDEN");

    // Only one request deletes the key, so two requests cannot both win.
    const won =
      (await redis.del(userSchema.redis.keys.adminClaimToken())) === 1;
    if (!won || (await this.adminExists())) throw new KnownError("FORBIDDEN");

    const user = await this.get(userId);
    await this.update(userId, {
      permissions: user.permissions | Permission.ADMIN,
    });
  }
}
