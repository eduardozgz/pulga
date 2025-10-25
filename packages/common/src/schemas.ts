import { z } from "zod/v4";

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
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type Session = z.infer<typeof sessionSchema>;

export const tokenDataSchema = z.object({
  user: userSchema,
  session: sessionSchema,
});
export type TokenData = z.infer<typeof tokenDataSchema>;
