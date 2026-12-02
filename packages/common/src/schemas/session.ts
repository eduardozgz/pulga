import { z } from "zod/v4";

import { userSchema } from "./user";

export const activeSessionSchema = z.object({
  token: z.string(),
  expiresAt: z.coerce.date(),
});
export type ActiveSession = z.infer<typeof activeSessionSchema>;

export const sessionSchema = z.object({
  ipAddress: z.string().nullable(),
  userAgent: z.string().nullable(),
  token: z.string(),
  userId: z.string(),
  expiresAt: z.coerce.date().optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});
export type Session = z.infer<typeof sessionSchema>;

export const tokenDataSchema = z.object({
  user: userSchema.object,
  session: sessionSchema,
});
export type TokenData = z.infer<typeof tokenDataSchema>;
