import { z } from "zod/v4";

import { paginatedResponseSchema, paginationQuerySchema } from "./pagination";

const userObjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.email(),
  emailVerified: z.boolean(),
  image: z.string().nullable(),
  permissions: z.number().int(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

const userUpdateSchema = userObjectSchema
  .omit({ id: true, createdAt: true, updatedAt: true })
  .partial();
export type UserUpdate = z.infer<typeof userUpdateSchema>;

export type User = z.infer<typeof userObjectSchema>;

const getManyUsersInputSchema = paginationQuerySchema.extend({
  search: z.string().optional(),
});

export type GetManyUsersInput = z.infer<typeof getManyUsersInputSchema>;

export const userSchema = {
  object: userObjectSchema,
  update: userUpdateSchema,
  redis: {
    keys: {
      adminClaimToken: () => "user:admin-claim-token",
    },
  },
  api: {
    list: {
      input: {
        query: getManyUsersInputSchema,
      },
      output: paginatedResponseSchema(userObjectSchema),
    },

    get: {
      input: {
        params: z.object({
          id: z.string(),
        }),
      },
      output: userObjectSchema,
    },

    update: {
      input: {
        params: z.object({
          id: z.string(),
        }),
        body: userUpdateSchema,
      },
      output: userObjectSchema,
    },

    delete: {
      input: {
        params: z.object({
          id: z.string(),
        }),
      },
    },

    claimAdmin: {
      input: {
        query: z.object({
          token: z.string(),
        }),
      },
    },
  },
};
