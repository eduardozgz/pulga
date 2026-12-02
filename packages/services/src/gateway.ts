import assert from "node:assert";
import { inspect } from "node:util";
import type { Redis } from "ioredis";
import type { IncomingMessage } from "node:http";
import type { RawData, WebSocket } from "ws";
import type { z } from "zod/v4";

import type {
  GatewayEventPub,
  GatewayEventSub,
} from "@app/common/schemas/geteway";
import { auth } from "@app/auth";
import { KnownError } from "@app/common/errors";
import { hasPermission, Permission } from "@app/common/permissions";
import { gatewayEventSchemaPub } from "@app/common/schemas/geteway";
import logger from "@app/logger";
import { redis } from "@app/redis";

export interface GatewayHandler {
  incomingMessage: (
    socket: WebSocket,
    payload: GatewayEventPub,
    userId: string,
  ) => unknown;
  onWsOpen?: (socket: WebSocket, userId: string) => void;
  onWsClose: (socket: WebSocket, userId: string) => unknown;
}

export class GatewayService {
  private static instance: GatewayService | null = null;
  private redisPubClient: Redis;
  private redisSubClient: Redis;
  private redisSubClientReady: Promise<void>;

  private channelsAndSockets = new Map<string, Set<WebSocket>>();
  private socketSubscriptions = new Map<WebSocket, Set<string>>();
  private socketUsers = new Map<WebSocket, string>();
  private socketLoggers = new Map<WebSocket, typeof logger>();
  private handlers = new Map<string, GatewayHandler>();

  private constructor(redisClient: Redis) {
    this.redisPubClient = redisClient.duplicate();
    this.redisSubClient = redisClient.duplicate();

    this.redisSubClientReady = new Promise((resolve) => {
      this.redisSubClient.once("ready", () => resolve());
    });
    this.redisSubClient.connect().catch((error: unknown) => {
      logger.error("Redis sub client failed to connect:", error);
    });

    this.redisSubClient.on("message", this.onRedisMessage.bind(this));
    this.redisSubClient.on("error", (error) => {
      logger.error("Redis sub client error:", error);
    });
    this.redisSubClient.on("close", () => {
      logger.warn("Redis sub client disconnected");
    });
    this.redisSubClient.on("reconnecting", () => {
      logger.info("Redis sub client reconnecting");
    });
    this.redisSubClient.on("reconnected", () => {
      logger.info("Redis sub client reconnected");
      this.resubscribeAllChannels();
    });
  }

  static getInstance(): GatewayService {
    GatewayService.instance ??= new GatewayService(redis);
    return GatewayService.instance;
  }

  public registerHandler(prefix: string, handler: GatewayHandler) {
    this.handlers.set(
      prefix.endsWith(":") ? prefix.slice(0, -1) : prefix,
      handler,
    );
  }

  public async onConnection(socket: WebSocket, req: IncomingMessage) {
    // The session check takes time. A client can send its first message
    // before the check ends. Keep these messages and handle them after it.
    const earlyMessages: RawData[] = [];
    const keepEarlyMessage = (message: RawData) => earlyMessages.push(message);
    socket.on("message", keepEarlyMessage);

    const session = await auth.api.getSession({
      headers: req.headers,
    });

    if (!session) {
      throw new KnownError("UNAUTHORIZED");
    }

    // Refuse users that are not activated. The REST API applies the same rule.
    if (!hasPermission(session.user.permissions, Permission.BASIC)) {
      throw new KnownError("FORBIDDEN");
    }

    const socketLogger = logger.child({
      ip: req.headers["X-Real-IP"] ?? req.socket.remoteAddress,
      userAgent: req.headers["user-agent"],
      user: session.session.userId,
    });

    socketLogger.info("WebSocket connection established");

    this.socketLoggers.set(socket, socketLogger);
    this.socketSubscriptions.set(socket, new Set());
    this.socketUsers.set(socket, session.session.userId);

    socket.on("message", (message) =>
      this.onWSMessage(socket, message, session.session.userId),
    );
    socket.on("close", () => this.onWSClose(socket));
    socket.on("error", (error) => {
      socketLogger.error("WebSocket error:", error);
      // Clean up the dead socket
      this.onWSClose(socket);
    });

    for (const handler of this.handlers.values()) {
      handler.onWsOpen?.(socket, session.session.userId);
    }

    socket.off("message", keepEarlyMessage);
    for (const message of earlyMessages) {
      this.onWSMessage(socket, message, session.session.userId);
    }
  }

  private onWSClose(socket: WebSocket) {
    this.socketLoggers.get(socket)?.info("WebSocket connection closed");

    // get all channels socket is subscribed to
    const socketSubscriptions = this.socketSubscriptions.get(socket);
    if (!socketSubscriptions) return;

    // delete socket from subscriptions
    this.socketSubscriptions.delete(socket);

    // unsubscribe socket from all channels
    for (const channel of socketSubscriptions) {
      this.unsubscribe(socket, channel);
    }

    const userId = this.socketUsers.get(socket);
    this.socketUsers.delete(socket);

    assert(userId);

    for (const handler of this.handlers.values()) {
      void (async () => {
        try {
          await handler.onWsClose(socket, userId);
        } catch (error) {
          this.socketLoggers
            .get(socket)
            ?.error("Failed to handle on WS close:", error);
        }
      })();
    }
  }

  public unsubscribe(socket: WebSocket, channel: string) {
    // delete socket from subscriptions
    this.socketSubscriptions.get(socket)?.delete(channel);

    // delete socket from channel
    const channelSockets = this.channelsAndSockets.get(channel);
    if (!channelSockets) return;
    channelSockets.delete(socket);

    // unsubscribe from channel in redis if there are no more sockets subscribed
    if (channelSockets.size === 0) {
      this.redisSubClient
        .unsubscribe(channel)
        .then(() => {
          this.channelsAndSockets.delete(channel);
        })
        .catch((error) => {
          logger.error("Failed to unsubscribe from channel:", channel, error);
        });
    }
  }

  public subscribe(socket: WebSocket, channel: string) {
    const channelSockets = this.channelsAndSockets.get(channel);
    const socketSubscriptions = this.socketSubscriptions.get(socket);
    assert(socketSubscriptions);

    if (channelSockets) {
      socketSubscriptions.add(channel);
      channelSockets.add(socket);

      return;
    }

    this.redisSubClientReady
      .then(() => this.redisSubClient.subscribe(channel))
      .then(() => {
        // This happens async, and now channelSockets might exist
        const channelSockets = this.channelsAndSockets.get(channel);

        if (channelSockets) {
          socketSubscriptions.add(channel);
          channelSockets.add(socket);
        } else {
          this.channelsAndSockets.set(channel, new Set([socket]));
          socketSubscriptions.add(channel);
        }
      })
      .catch((error) => {
        logger.error("Failed to subscribe to channel:", channel, error);
      });
  }

  private resubscribeAllChannels(retryCount = 0) {
    const channels = Array.from(this.channelsAndSockets.keys());

    if (channels.length === 0) {
      return;
    }

    if (retryCount > 10) {
      logger.error(
        "Failed to resubscribe to channels after 10 retries, closing existing connections",
      );
      const socketsSnaphots = Array.from(this.socketSubscriptions.entries());

      for (const [socket] of socketsSnaphots) {
        this.onWSClose(socket);
      }

      return;
    }

    this.redisSubClient
      .subscribe(...channels)
      .then(() => {
        logger.info(`Successfully resubscribed to ${channels.length} channels`);
      })
      .catch((error) => {
        logger.error(
          "Failed to resubscribe to channels after reconnection:",
          error,
        );
        const delay = Math.min(1000 * Math.pow(2, retryCount), 30000); // Max 30s
        setTimeout(() => {
          this.resubscribeAllChannels(retryCount + 1);
        }, delay);
      });
  }

  private onWSMessage(socket: WebSocket, message: RawData, userId: string) {
    if (Array.isArray(message)) {
      for (const msg of message) {
        this.onWSMessage(socket, msg, userId);
      }
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-base-to-string
    const stringMessage = message.toString();

    let payload: z.infer<typeof gatewayEventSchemaPub>;
    try {
      const parsedMessage = JSON.parse(stringMessage);

      this.socketLoggers
        .get(socket)
        ?.info(
          `WebSocket message received: ${inspect(parsedMessage, { depth: null })}`,
        );

      payload = gatewayEventSchemaPub.parse(parsedMessage);
    } catch (error) {
      this.socketLoggers
        .get(socket)
        ?.error("Failed to parse message:", stringMessage, error);
      return;
    }

    const handler = this.handlers.get(payload.id.split(":")[0] ?? "");
    if (handler) {
      void (async () => {
        try {
          await handler.incomingMessage(socket, payload, userId);
        } catch (error) {
          this.socketLoggers
            .get(socket)
            ?.error("Failed to handle incoming message:", error);
        }
      })();
    }
  }

  public publish(channel: string, message: GatewayEventSub) {
    const serializedMessage = JSON.stringify(message);

    this.redisPubClient.publish(channel, serializedMessage).catch((error) => {
      logger.error("Failed to publish message to channel:", channel, error);
    });
  }

  private onRedisMessage(channel: string, message: string) {
    this.channelsAndSockets.get(channel)?.forEach((socket) => {
      socket.send(message, (error) => {
        if (error) {
          this.socketLoggers
            .get(socket)
            ?.error("Failed to send message to socket:", socket.url, error);
          // Clean up the dead socket
          this.onWSClose(socket);
        }
      });
    });
  }
}
