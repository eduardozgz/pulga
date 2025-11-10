import type { PaginatedResponse } from "@app/common/schemas/pagination";
import type { UserUpdate } from "@app/common/schemas/user";
import type { User } from "@app/db/client";
import { db } from "@app/db";

import { SessionService } from "./session";

export class UserService {
  static async listUsers(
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

  static async getUser(id: string): Promise<NonNullable<User>> {
    return db.user.findUniqueOrThrow({ where: { id } });
  }

  static async updateUser(id: string, data: UserUpdate) {
    const [user] = await Promise.all([
      db.user.update({ where: { id }, data }),
      SessionService.updateTokens(id, data),
    ]);

    return user;
  }

  static async deleteUser(id: string) {
    await Promise.all([
      db.user.delete({ where: { id } }),
      SessionService.deleteTokens(id),
    ]);
  }

  static async getUsers(
    ids: string[],
  ): Promise<{ id: string; name: string }[]> {
    return await db.user.findMany({ where: { id: { in: ids } } });
  }
}
