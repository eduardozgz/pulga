import type { AppSettingsUpdate } from "@app/common/schemas/appSettings.schema";
import { db } from "@app/db";

export class AppSettingsService {
  static async getAppSettings() {
    let appSettings = await db.appSettings.findFirst();

    appSettings ??= await db.appSettings.create({
      data: {
        userAutoActivationEnabled: false,
      },
    });

    return appSettings;
  }

  static async updateAppSettings(data: AppSettingsUpdate) {
    const appSettings = await db.appSettings.findFirst();

    if (appSettings) {
      return await db.appSettings.update({
        where: { id: appSettings.id },
        data,
      });
    } else {
      return await db.appSettings.create({
        data: {
          userAutoActivationEnabled: data.userAutoActivationEnabled ?? false,
        },
      });
    }
  }
}
