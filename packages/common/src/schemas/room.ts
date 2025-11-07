import { z } from "zod/v4";

const roomObjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  movieId: z.string().nullable(),
  ownerId: z.string(),
  playing: z.boolean(),
  timestamp: z.number(),
  anyoneCanModify: z.object({
    playing: z.boolean(),
    timestamp: z.number(),
  }),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

const roomCreateSchema = roomObjectSchema
  .omit({ id: true, createdAt: true, updatedAt: true })
  .partial({
    movieId: true,
    anyoneCanModify: true,
  });
export type RoomCreate = z.infer<typeof roomCreateSchema>;

const roomUpdateSchema = roomObjectSchema
  .omit({ id: true, ownerId: true, createdAt: true, updatedAt: true })
  .partial();
export type RoomUpdate = z.infer<typeof roomUpdateSchema>;

export type Room = z.infer<typeof roomObjectSchema>;

export const roomSchema = {
  object: roomObjectSchema,
  create: roomCreateSchema,
  update: roomUpdateSchema,
  api: {
    getMany: {
      input: {
        query: z.object({
          skip: z.coerce.number().optional(),
          limit: z.coerce.number().optional(),
          search: z.string().optional(),
        }),
      },
      output: roomObjectSchema.array(),
    },

    create: {
      input: {
        body: roomCreateSchema,
      },
      output: roomObjectSchema,
    },

    get: {
      input: {
        params: z.object({
          id: z.string(),
        }),
      },
      output: roomObjectSchema,
    },

    update: {
      input: {
        params: z.object({
          id: z.string(),
        }),
        body: roomUpdateSchema,
      },
      output: roomObjectSchema,
    },

    delete: {
      input: {
        params: z.object({
          id: z.string(),
        }),
      },
    },
  },
};
