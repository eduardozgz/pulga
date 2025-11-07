import type { Room, RoomCreate, RoomUpdate } from "@app/common/schemas/room";
import { KnownError } from "@app/common/errors";
import { roomSchema } from "@app/common/schemas/room";
import { redis } from "@app/redis";

const ROOM_KEY_PREFIX = "room:";
const ROOMS_SET_KEY = "rooms";

export class RoomService {
  private static getRoomKey(id: string): string {
    return `${ROOM_KEY_PREFIX}${id}`;
  }

  static async getRooms(options: {
    skip?: number;
    limit?: number;
    search?: string;
  }): Promise<Room[]> {
    const { skip = 0, limit = 20, search } = options;

    // Get all room IDs from the set
    const roomIds = await redis.smembers(ROOMS_SET_KEY);

    // Fetch all rooms
    const pipeline = redis.pipeline();
    for (const id of roomIds) {
      pipeline.get(this.getRoomKey(id));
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

  static async createRoom(data: RoomCreate): Promise<Room> {
    // Generate a unique ID
    const id = crypto.randomUUID();

    const now = new Date();
    const room: Room = {
      id,
      name: data.name,
      movieId: data.movieId ?? null,
      ownerId: data.ownerId,
      playing: false,
      timestamp: 0,
      anyoneCanModify: {
        playing: false,
        timestamp: 0,
        ...data.anyoneCanModify,
      },
      createdAt: now,
      updatedAt: now,
    };

    // Save the room
    await redis
      .pipeline()
      .set(this.getRoomKey(id), JSON.stringify(room))
      .sadd(ROOMS_SET_KEY, id)
      .exec();

    return room;
  }

  static async getRoom(id: string): Promise<Room> {
    const data = await redis.get(this.getRoomKey(id));

    if (!data) {
      throw new Error("Room not found");
    }

    return roomSchema.object.parse(JSON.parse(data));
  }

  static async updateRoom(
    id: string,
    data: RoomUpdate,
    authenticatedUserId: string,
  ): Promise<Room> {
    const room = await this.getRoom(id);

    if (room.ownerId !== authenticatedUserId) {
      if ("playing" in data && !room.anyoneCanModify.playing) {
        throw new KnownError("FORBIDDEN");
      }

      if ("timestamp" in data && !room.anyoneCanModify.timestamp) {
        throw new KnownError("FORBIDDEN");
      }
    }

    const updatedRoom: Room = {
      ...room,
      ...data,
      updatedAt: new Date(),
    };

    await redis.set(this.getRoomKey(id), JSON.stringify(updatedRoom));

    return updatedRoom;
  }

  static async deleteRoom(
    id: string,
    authenticatedUserId: string,
  ): Promise<void> {
    const room = await this.getRoom(id);

    if (room.ownerId !== authenticatedUserId) {
      throw new KnownError("FORBIDDEN");
    }

    await redis
      .pipeline()
      .del(this.getRoomKey(id))
      .srem(ROOMS_SET_KEY, id)
      .exec();
  }
}
