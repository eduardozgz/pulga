import type { UserUpdate } from "@app/common/schemas";
import { db } from "@app/db";

import { SessionService } from "./session.service";

export class UserService {
  static async listUsers() {
    return await db.user.findMany();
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
}
