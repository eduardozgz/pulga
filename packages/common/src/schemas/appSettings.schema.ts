import { z } from "zod/v4";

const appSettingsObjectSchema = z.object({
  id: z.string(),
  userAutoActivationEnabled: z.boolean(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});
export type AppSettings = z.infer<typeof appSettingsObjectSchema>;

const appSettingsUpdateSchema = appSettingsObjectSchema
  .omit({ id: true, createdAt: true, updatedAt: true })
  .partial();
export type AppSettingsUpdate = z.infer<typeof appSettingsUpdateSchema>;

export const appSettingsSchema = {
  object: appSettingsObjectSchema,
  update: appSettingsUpdateSchema,
  api: {
    get: {
      output: appSettingsObjectSchema,
    },
    update: {
      input: {
        body: appSettingsUpdateSchema,
      },
      output: appSettingsObjectSchema,
    },
  },
};
