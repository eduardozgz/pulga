import { z } from "zod/v4";

import type { Room, RoomCreate, RoomUpdate } from "@app/common/schemas/room";
import { KnownError } from "@app/common/errors";
import {
  getStatePosition,
  roomSchema,
  stateObjectSchema,
} from "@app/common/schemas/room";
import logger from "@app/logger";
import { redis } from "@app/redis";

import { GatewayService } from "./gateway";
import { UserService } from "./user";

const CHAT_USER_CACHE_MS = 60_000;
const CHAT_USER_CACHE_MAX_ENTRIES = 10_000;

export class RoomService {
  static async getMany(options: {
    skip?: number;
    limit?: number;
    search?: string;
  }): Promise<Room[]> {
    const { skip = 0, limit = 20, search } = options;

    // Get all room IDs from the set
    const roomIds = await redis.smembers(roomSchema.gatewayRedisKeys.rooms());

    // Fetch all rooms
    const pipeline = redis.pipeline();
    for (const id of roomIds) {
      pipeline.get(roomSchema.gatewayRedisKeys.room(id));
    }
    const results = await pipeline.exec();

    // Parse and filter rooms
    let rooms: Room[] = results
      ? results
          .map(([err, data]) => {
            if (err || !data) return null;
            try {
              return roomSchema.object.parse(JSON.parse(data as string));
            } catch {
              return null;
            }
          })
          .filter((room): room is Room => room !== null)
      : [];

    // Filter by search if provided
    if (search) {
      const searchLower = search.toLowerCase();
      rooms = rooms.filter((room) =>
        room.name.toLowerCase().includes(searchLower),
      );
    }

    // Sort by creation date (newest first)
    rooms.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    // Apply skip and limit
    return rooms.slice(skip, skip + limit);
  }

  static async create(data: RoomCreate & { ownerId: string }): Promise<Room> {
    // Generate a unique ID
    const id = crypto.randomUUID();

    const now = new Date();
    const room: Room = {
      id,
      name: data.name,
      movieId: data.movieId ?? null,
      ownerId: data.ownerId,
      anyoneCanModify: {
        playing: false,
        timestamp: false,
      },
      createdAt: now,
      updatedAt: now,
    };

    // Save the room
    await redis
      .pipeline()
      .set(roomSchema.gatewayRedisKeys.room(id), JSON.stringify(room))
      .sadd(roomSchema.gatewayRedisKeys.rooms(), id)
      .set(roomSchema.gatewayRedisKeys.lastActivity(id), JSON.stringify(now))
      .exec();

    RoomService.publishListChange(id);

    return room;
  }

  static async get(id: string): Promise<Room> {
    const data = await redis.get(roomSchema.gatewayRedisKeys.room(id));

    if (!data) {
      throw new KnownError("NOT_FOUND");
    }

    return roomSchema.object.parse(JSON.parse(data));
  }

  static async update(
    id: string,
    data: RoomUpdate,
    authenticatedUserId: string,
  ): Promise<Room> {
    const room = await this.get(id);

    if (room.ownerId !== authenticatedUserId) {
      throw new KnownError("FORBIDDEN");
    }

    const updatedRoom: Room = {
      ...room,
      ...data,
      updatedAt: new Date(),
    };

    await redis.set(
      roomSchema.gatewayRedisKeys.room(id),
      JSON.stringify(updatedRoom satisfies z.infer<typeof roomSchema.object>),
    );

    if (updatedRoom.movieId !== room.movieId) {
      // A new movie starts from 0:00 for everyone.
      // Without a movie, everyone goes back to the waiting room.
      const currentState = await RoomService.getState(id);
      await RoomService.updateState(
        id,
        updatedRoom.movieId
          ? { ...currentState, timestamp: 0, timestampIssueDate: new Date() }
          : {
              onWaitingRoom: true,
              playing: false,
              timestamp: 0,
              timestampIssueDate: new Date(),
            },
        authenticatedUserId,
      );
    }

    GatewayService.getInstance().publish(roomSchema.gatewayPubSubChannel(id), {
      id: "room:stale-data",
      payload: { roomId: id },
    });

    RoomService.updateLastActivity(id);
    RoomService.publishListChange(id);

    return updatedRoom;
  }

  static async delete(id: string, authenticatedUserId?: string): Promise<void> {
    const room = await this.get(id);

    if (authenticatedUserId && room.ownerId !== authenticatedUserId) {
      throw new KnownError("FORBIDDEN");
    }

    await redis
      .pipeline()
      .del(roomSchema.gatewayRedisKeys.room(id))
      .srem(roomSchema.gatewayRedisKeys.rooms(), id)
      .del(roomSchema.gatewayRedisKeys.state(id))
      .del(roomSchema.gatewayRedisKeys.users(id))
      .del(roomSchema.gatewayRedisKeys.lastActivity(id))
      .exec();

    GatewayService.getInstance().publish(roomSchema.gatewayPubSubChannel(id), {
      id: "room:delete",
      payload: undefined,
    });
    RoomService.publishListChange(id);
  }

  static async join(userId: string, roomId: string) {
    const added = await redis.sadd(
      roomSchema.gatewayRedisKeys.users(roomId),
      userId,
    );

    if (added > 0) {
      const user = await UserService.get(userId);

      GatewayService.getInstance().publish(
        roomSchema.gatewayPubSubChannel(roomId),
        {
          id: "room:join",
          payload: { user: { id: userId, name: user.name } },
        },
      );
    }

    GatewayService.getInstance().publish(
      roomSchema.gatewayPubSubChannel(roomId),
      { id: "room:users", payload: await this.getUsers(roomId) },
    );

    RoomService.publishListChange(roomId);
  }

  static async leave(userId: string, roomId: string): Promise<void> {
    const removed = await redis.srem(
      roomSchema.gatewayRedisKeys.users(roomId),
      userId,
    );

    if (removed > 0) {
      const user = await UserService.get(userId);

      GatewayService.getInstance().publish(
        roomSchema.gatewayPubSubChannel(roomId),
        {
          id: "room:leave",
          payload: { user: { id: userId, name: user.name } },
        },
      );
    }

    GatewayService.getInstance().publish(
      roomSchema.gatewayPubSubChannel(roomId),
      { id: "room:users", payload: await this.getUsers(roomId) },
    );

    RoomService.updateLastActivity(roomId);
    RoomService.publishListChange(roomId);
  }

  static async getUsers(
    roomId: string,
  ): Promise<{ id: string; name: string }[]> {
    const userIds = await redis.smembers(
      roomSchema.gatewayRedisKeys.users(roomId),
    );
    const users = await UserService.getManyByIds(userIds);

    return users.map((user) => ({ id: user.id, name: user.name }));
  }

  static async getState(
    roomId: string,
  ): Promise<z.infer<typeof stateObjectSchema>> {
    const state = await redis.get(roomSchema.gatewayRedisKeys.state(roomId));

    if (!state)
      return {
        onWaitingRoom: true,
        playing: false,
        timestamp: 0,
        timestampIssueDate: new Date(),
      };

    return stateObjectSchema.parse(JSON.parse(state));
  }

  static async updateState(
    roomId: string,
    newState: z.infer<typeof stateObjectSchema>,
    authenticatedUserId: string,
  ): Promise<void> {
    const room = await RoomService.get(roomId);
    const currentState = await RoomService.getState(roomId);
    let stateToSave = newState;

    if (room.ownerId !== authenticatedUserId) {
      const playingChanged = newState.playing !== currentState.playing;

      if (!room.anyoneCanModify.playing && playingChanged) {
        throw new KnownError("FORBIDDEN");
      }

      if (!room.anyoneCanModify.timestamp) {
        if (playingChanged) {
          // Play and pause keep the current position, so they cannot seek
          const now = new Date();
          stateToSave = {
            ...newState,
            timestamp: getStatePosition(currentState, now),
            timestampIssueDate: now,
          };
        } else if (
          newState.timestamp !== currentState.timestamp ||
          newState.timestampIssueDate.getTime() !==
            currentState.timestampIssueDate.getTime()
        ) {
          throw new KnownError("FORBIDDEN");
        }
      }

      if (newState.onWaitingRoom !== currentState.onWaitingRoom) {
        throw new KnownError("FORBIDDEN");
      }
    }

    await redis.set(
      roomSchema.gatewayRedisKeys.state(roomId),
      JSON.stringify(stateToSave satisfies z.infer<typeof stateObjectSchema>),
    );

    GatewayService.getInstance().publish(
      roomSchema.gatewayPubSubChannel(roomId),
      { id: "room:state", payload: await RoomService.getState(roomId) },
    );

    RoomService.updateLastActivity(roomId);

    if (stateToSave.onWaitingRoom !== currentState.onWaitingRoom) {
      RoomService.publishListChange(roomId);
    }
  }

  // The name and image of the users that write in a chat. Without it, each
  // message reads its user from the database. A change of name or image
  // shows in the chat after CHAT_USER_CACHE_MS at most.
  private static chatUsers = new Map<
    string,
    { name: string; image: string | null; expires: number }
  >();

  private static async getChatUser(userId: string) {
    const now = Date.now();
    const cached = RoomService.chatUsers.get(userId);
    if (cached && cached.expires > now) return cached;

    const user = await UserService.get(userId);
    const entry = {
      name: user.name,
      image: user.image,
      expires: now + CHAT_USER_CACHE_MS,
    };

    if (RoomService.chatUsers.size >= CHAT_USER_CACHE_MAX_ENTRIES) {
      for (const [id, value] of RoomService.chatUsers) {
        if (value.expires <= now) RoomService.chatUsers.delete(id);
      }
    }
    RoomService.chatUsers.set(userId, entry);

    return entry;
  }

  static async sendMessage(
    roomId: string,
    userId: string,
    message: string,
    nonce: string,
  ): Promise<void> {
    const user = await RoomService.getChatUser(userId);

    GatewayService.getInstance().publish(
      roomSchema.gatewayPubSubChannel(roomId),
      {
        id: "room:message",
        payload: {
          nonce,
          user: { id: userId, name: user.name, image: user.image },
          content: message.trim(),
        },
      },
    );

    RoomService.updateLastActivity(roomId);
  }

  static updateLastActivity(roomId: string) {
    redis
      .set(
        roomSchema.gatewayRedisKeys.lastActivity(roomId),
        JSON.stringify(new Date()),
        // only update the key of a room that still exists, so a late leave
        // after a delete does not leave an orphan key behind
        "XX",
      )
      .catch(() =>
        logger.error(`Failed to update last activity for room ${roomId}`),
      );
  }

  static async getLastActivity(roomId: string): Promise<Date> {
    const lastActivityRaw = await redis.get(
      roomSchema.gatewayRedisKeys.lastActivity(roomId),
    );

    return z.coerce.date().parse(lastActivityRaw);
  }

  static async getAbandoned(olderThan: Date): Promise<string[]> {
    const roomIds = await redis.smembers(roomSchema.gatewayRedisKeys.rooms());

    if (!roomIds.length) return [];

    const roomActivitiesRaw = await redis.mget(
      roomIds.map((id) => roomSchema.gatewayRedisKeys.lastActivity(id)),
    );

    const roomActivities = roomActivitiesRaw.map((activity) =>
      activity ? z.coerce.date().parse(JSON.parse(activity)) : null,
    );

    return roomIds.filter((_, index) => {
      const roomActivity = roomActivities[index];

      if (!roomActivity) return false;

      return roomActivity.getTime() < olderThan.getTime();
    });
  }

  static publishListChange(roomId: string) {
    GatewayService.getInstance().publish(
      roomSchema.gatewayListPubSubChannel(),
      { id: "rooms:stale-data", payload: { roomId } },
    );
  }
}
