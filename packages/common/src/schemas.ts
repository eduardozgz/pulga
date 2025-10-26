import { z } from "zod/v4";

// Pagination schemas
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().optional(),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export const paginationMetaSchema = z.object({
  page: z.number().int().min(0),
  limit: z.number().int().min(1),
  total: z.number().int().min(0),
  totalPages: z.number().int().min(0),
});
export type PaginationMeta = z.infer<typeof paginationMetaSchema>;

export const paginatedResponseSchema = <T extends z.ZodTypeAny>(
  dataSchema: T,
) =>
  z.object({
    data: z.array(dataSchema),
    pagination: paginationMetaSchema,
  });

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationMeta;
}

export const userSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.email(),
  emailVerified: z.boolean(),
  image: z.string().nullable(),
  permissions: z.number().int(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});
export type User = z.infer<typeof userSchema>;

export const userUpdateSchema = userSchema
  .omit({ id: true, createdAt: true, updatedAt: true })
  .partial();
export type UserUpdate = z.infer<typeof userUpdateSchema>;

export const activeSessionSchema = z.object({
  token: z.string(),
  expiresAt: z.number(),
});
export type ActiveSession = z.infer<typeof activeSessionSchema>;

export const sessionSchema = z.object({
  ipAddress: z.string().nullable(),
  userAgent: z.string().nullable(),
  token: z.string(),
  userId: z.string(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});
export type Session = z.infer<typeof sessionSchema>;

export const tokenDataSchema = z.object({
  user: userSchema,
  session: sessionSchema,
});
export type TokenData = z.infer<typeof tokenDataSchema>;

export const appSettingsSchema = z.object({
  id: z.string(),
  userAutoActivationEnabled: z.boolean(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});
export type AppSettings = z.infer<typeof appSettingsSchema>;

export const appSettingsUpdateSchema = appSettingsSchema
  .omit({ id: true, createdAt: true, updatedAt: true })
  .partial();
export type AppSettingsUpdate = z.infer<typeof appSettingsUpdateSchema>;
