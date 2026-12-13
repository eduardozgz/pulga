import { z } from "zod/v4";

import { KnownErrorNames } from "../error-names";

const roomObjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  movieId: z.string().nullable(),
  ownerId: z.string(),
  anyoneCanModify: z.object({
    playing: z.boolean(),
    timestamp: z.boolean(),
  }),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

const roomCreateSchema = roomObjectSchema.pick({ name: true, movieId: true });
export type RoomCreate = z.infer<typeof roomCreateSchema>;

const roomUpdateSchema = roomObjectSchema
  .omit({ id: true, ownerId: true, createdAt: true, updatedAt: true })
  .partial();
export type RoomUpdate = z.infer<typeof roomUpdateSchema>;

export type Room = z.infer<typeof roomObjectSchema>;

export const messageObjectSchema = z.object({
  nonce: z.string(),
  user: z.object({
    id: z.string(),
    name: z.string(),
    image: z.string().nullable(),
  }),
  content: z.string(),
});

export const stateObjectSchema = z.object({
  onWaitingRoom: z.boolean(),
  playing: z.boolean(),
  timestamp: z.number(),
  timestampIssueDate: z.coerce.date(),
});

/** Playback position in seconds that the state points to at the given time */
export const getStatePosition = (
  state: z.infer<typeof stateObjectSchema>,
  now: Date = new Date(),
): number => {
  if (!state.playing) return state.timestamp;

  return (
    state.timestamp +
    (now.getTime() - new Date(state.timestampIssueDate).getTime()) / 1000
  );
};

export const usersObjectSchema = z.array(
  z.object({ id: z.string(), name: z.string() }),
);

const GATEWAY_EVENT_ID_PREFIX = "room:" as const;

export const roomSchema = {
  object: roomObjectSchema,
  create: roomCreateSchema,
  update: roomUpdateSchema,
  redis: {
    keys: {
      rooms: () => "rooms",
      room: (roomId: string) => `room:${roomId}`,
      users: (roomId: string) => `room:${roomId}:users`,
      state: (roomId: string) => `room:${roomId}:state`,
      lastActivity: (roomId: string) => `room:${roomId}:last-activity`,
    },
    channels: {
      room: (roomId: string) => `room:${roomId}`,
      list: () => "rooms:list",
    },
  },
  GATEWAY_EVENT_ID_PREFIX,
  gateway: {
    join: {
      pub: z.object({
        id: z.literal(`${GATEWAY_EVENT_ID_PREFIX}join`),
        payload: z.object({
          roomId: z.string(),
        }),
      }),
      sub: z.object({
        id: z.literal(`${GATEWAY_EVENT_ID_PREFIX}join`),
        payload: z.object({
          user: z.object({
            id: z.string(),
            name: z.string(),
          }),
        }),
      }),
    },
    leave: {
      pub: z.object({
        id: z.literal(`${GATEWAY_EVENT_ID_PREFIX}leave`),
        payload: z.void(),
      }),
      sub: z.object({
        id: z.literal(`${GATEWAY_EVENT_ID_PREFIX}leave`),
        payload: z.object({
          user: z.object({
            id: z.string(),
            name: z.string(),
          }),
        }),
      }),
    },
    message: {
      pub: z.object({
        id: z.literal(`${GATEWAY_EVENT_ID_PREFIX}message`),
        payload: messageObjectSchema.omit({ user: true }),
      }),
      sub: z.object({
        id: z.literal(`${GATEWAY_EVENT_ID_PREFIX}message`),
        payload: messageObjectSchema,
      }),
    },
    state: {
      pub: z.object({
        id: z.literal(`${GATEWAY_EVENT_ID_PREFIX}state`),
        payload: stateObjectSchema,
      }),
      sub: z.object({
        id: z.literal(`${GATEWAY_EVENT_ID_PREFIX}state`),
        payload: stateObjectSchema,
      }),
    },
    users: {
      sub: z.object({
        id: z.literal(`${GATEWAY_EVENT_ID_PREFIX}users`),
        payload: usersObjectSchema,
      }),
    },
    staleData: {
      sub: z.object({
        id: z.literal(`${GATEWAY_EVENT_ID_PREFIX}stale-data`),
        payload: z.object({
          roomId: z.string(),
        }),
      }),
    },
    delete: {
      sub: z.object({
        id: z.literal(`${GATEWAY_EVENT_ID_PREFIX}delete`),
        payload: z.void(),
      }),
    },
    error: {
      sub: z.object({
        id: z.literal(`${GATEWAY_EVENT_ID_PREFIX}error`),
        payload: z.object({
          event: z.enum([
            `${GATEWAY_EVENT_ID_PREFIX}join`,
            `${GATEWAY_EVENT_ID_PREFIX}state`,
          ]),
          roomId: z.string(),
          error: z.enum(KnownErrorNames),
        }),
      }),
    },
    listStaleData: {
      sub: z.object({
        id: z.literal("rooms:stale-data"),
        payload: z.object({
          roomId: z.string(),
        }),
      }),
    },
  },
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

    getUsers: {
      input: {
        params: z.object({
          id: z.string(),
        }),
      },
      output: usersObjectSchema,
    },

    getState: {
      input: {
        params: z.object({
          id: z.string(),
        }),
      },
      output: stateObjectSchema,
    },
  },
};
