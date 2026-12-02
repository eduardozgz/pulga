import { z } from "zod/v4";

import { KnownError, KnownErrorNames } from "@app/common/errors";
import { transcodingPerformPayloadSchema } from "@app/common/schemas/transcodings";
import { MediaType } from "@app/db";
import logger from "@app/logger";
import { redis, Redlock } from "@app/redis";

type RequestType = "probeUpload" | "performTranscoding";

const requestSchemas = {
  probeUpload: {
    input: z.object({
      uploadId: z.string(),
    }),
    output: z.object({
      streams: z.array(
        z.object({
          index: z.number(),
          type: z.enum(MediaType),
          language: z.string(),
          name: z.string(),
          codec: z.string(),
          bitrate: z.number().nullable().optional(),
          width: z.number().nullable().optional(),
          height: z.number().nullable().optional(),
          isHdr: z.boolean().nullable().optional(),
          channels: z.number().nullable().optional(),
        }),
      ),
      duration: z.coerce.number(),
    }),
  },
  performTranscoding: {
    input: transcodingPerformPayloadSchema,
    output: z.void(),
  },
} as const satisfies Record<
  RequestType,
  {
    input: z.ZodSchema;
    output: z.ZodSchema;
  }
>;

const inputPayloadSchema = z.object({
  requestId: z.string(),
  type: z.enum(Object.keys(requestSchemas) as [RequestType, ...RequestType[]]),
  args: z.unknown(),
});

const serializedErrorSchema = z
  .object({
    message: z.string(),
    stack: z.string().optional(),
    name: z.string().optional(),
    known: z.boolean().optional(),
  })
  .transform((data) => {
    const knownName = z.enum(KnownErrorNames).safeParse(data.message);
    const error =
      data.known && knownName.success
        ? new KnownError(knownName.data)
        : new Error(data.message);
    error.name = data.name ?? "RemoteError";
    if (data.stack) {
      error.stack = data.stack;
    }
    return error;
  });

const outputPayloadSchema = z.discriminatedUnion("state", [
  z.object({
    state: z.literal("error"),
    requestId: z.string(),
    error: serializedErrorSchema,
  }),
  z.object({
    state: z.literal("success"),
    requestId: z.string(),
    output: z.unknown(),
  }),
]);

type GetInput<T extends keyof typeof requestSchemas = RequestType> = z.infer<
  (typeof requestSchemas)[T]["input"]
>;
type GetOutput<T extends keyof typeof requestSchemas = RequestType> = z.infer<
  (typeof requestSchemas)[T]["output"]
>;

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (error: unknown) => void;
  timeoutId: NodeJS.Timeout;
}

let instance: WorkerService | null = null;

export class WorkerService {
  private initialized = false;
  private redisRequestChannel = "worker:requests";
  private redisResponseChannel = "worker:responses";
  private redisLockRequestKey = "worker:lock-request";
  private redisLock: Redlock;
  private redisPubClient;
  private redisSubClient;
  private timeout = 10000;
  private requests = new Map<string, PendingRequest>();

  private constructor() {
    this.redisLock = new Redlock([redis], {
      driftFactor: 0.01,
      retryCount: 10,
      retryDelay: 1000,
      retryJitter: 1000,
    });
    this.redisPubClient = redis.duplicate();
    this.redisSubClient = redis.duplicate();

    this.setupErrorHandlers();
  }

  static getInstance(): WorkerService {
    instance ??= new WorkerService();
    return instance;
  }

  private setupErrorHandlers() {
    this.redisPubClient.on("error", (error: Error) => {
      logger.error("Redis pub client error:", error);
    });

    this.redisSubClient.on("error", (error: Error) => {
      logger.error("Redis sub client error:", error);
    });

    this.redisPubClient.on("close", () => {
      logger.warn("Redis pub client disconnected");
    });

    this.redisSubClient.on("close", () => {
      logger.warn("Redis sub client disconnected");
    });

    this.redisPubClient.on("reconnecting", () => {
      logger.info("Redis pub client reconnecting");
    });

    this.redisSubClient.on("reconnecting", () => {
      logger.info("Redis sub client reconnecting");
    });
  }

  private serializeError(error: unknown) {
    if (error instanceof Error) {
      return {
        message: error.message,
        stack: error.stack,
        name: error.name,
        known: error instanceof KnownError,
      };
    }
    return {
      message: String(error),
      name: "UnknownError",
    };
  }

  async setupServer(handlers: {
    [P in keyof typeof requestSchemas]: (
      args: GetInput<P>,
    ) => Promise<GetOutput<P>> | GetOutput<P>;
  }) {
    if (this.initialized) return;
    this.initialized = true;

    await Promise.all([
      this.redisPubClient.connect(),
      this.redisSubClient.connect(),
    ]);

    await this.redisSubClient.subscribe(this.redisRequestChannel);

    this.redisSubClient.on("message", (channel, message) => {
      if (channel !== this.redisRequestChannel) return;

      let payload: z.infer<typeof inputPayloadSchema>;
      try {
        const rawPayload = JSON.parse(message);
        payload = inputPayloadSchema.parse(rawPayload);
      } catch (error) {
        // Validation failed - just log and return, let other workers try
        logger.error(
          "Failed to parse/validate payload:",
          error instanceof Error ? error : new Error(String(error)),
        );
        return;
      }

      // Validate the args with the appropriate schema
      let validatedArgs: unknown;
      try {
        const schema = requestSchemas[payload.type];
        validatedArgs = schema.input.parse(payload.args);
      } catch (error) {
        // Args validation failed - just log and return, let other workers try
        logger.error(
          "Failed to validate args for request:",
          payload.requestId,
          error instanceof Error ? error : new Error(String(error)),
        );
        return;
      }

      // Now acquire lock and process the request
      void this.redisLock
        .acquire([this.redisLockRequestKey], this.timeout)
        .then(async (lock) => {
          try {
            const handler = handlers[payload.type] as (
              args: unknown,
            ) => unknown;

            const output = await handler(validatedArgs);

            await this.redisPubClient.publish(
              this.redisResponseChannel,
              JSON.stringify({
                state: "success",
                requestId: payload.requestId,
                output,
              } satisfies z.infer<typeof outputPayloadSchema>),
            );
          } catch (error) {
            await this.redisPubClient.publish(
              this.redisResponseChannel,
              JSON.stringify({
                state: "error",
                requestId: payload.requestId,
                error: this.serializeError(error),
              } satisfies z.infer<typeof outputPayloadSchema>),
            );
          } finally {
            await lock.release().catch((releaseError: unknown) => {
              logger.error(
                "Failed to release lock:",
                releaseError instanceof Error
                  ? releaseError
                  : new Error(String(releaseError)),
              );
            });
          }
        })
        .catch(() => {
          // Failed to acquire lock - another worker is handling it, so we do nothing
        });
    });
  }

  async setupClient() {
    if (this.initialized) return;
    this.initialized = true;

    await Promise.all([
      this.redisPubClient.connect(),
      this.redisSubClient.connect(),
    ]);

    await this.redisSubClient.subscribe(this.redisResponseChannel);

    this.redisSubClient.on("message", (channel, message) => {
      if (channel !== this.redisResponseChannel) return;

      let payload: z.infer<typeof outputPayloadSchema>;
      try {
        const rawPayload = JSON.parse(message);
        payload = outputPayloadSchema.parse(rawPayload);
      } catch (error) {
        // Failed to parse response - log and ignore
        logger.error(
          "Failed to parse/validate response payload:",
          error instanceof Error ? error : new Error(String(error)),
        );
        return;
      }

      const request = this.requests.get(payload.requestId);

      if (!request) return;

      // Clean up
      clearTimeout(request.timeoutId);
      this.requests.delete(payload.requestId);

      if (payload.state === "success") {
        request.resolve(payload.output);
      } else {
        request.reject(payload.error);
      }
    });
  }

  async request<
    T extends keyof typeof requestSchemas,
    I extends GetInput<T>,
    O extends GetOutput<T>,
  >(type: T, args: I): Promise<O> {
    await this.setupClient();

    const requestId = crypto.randomUUID();

    const output: unknown = await new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        this.requests.delete(requestId);
        reject(new Error("Request timed out"));
      }, this.timeout);

      this.requests.set(requestId, {
        resolve: (value: unknown) => {
          clearTimeout(timeoutId);
          resolve(value);
        },
        reject: (error: unknown) => {
          clearTimeout(timeoutId);
          reject(error instanceof Error ? error : new Error(String(error)));
        },
        timeoutId,
      });

      this.redisPubClient
        .publish(
          this.redisRequestChannel,
          JSON.stringify({
            requestId,
            type,
            args,
          } satisfies z.infer<typeof inputPayloadSchema>),
        )
        .catch((publishError: unknown) => {
          clearTimeout(timeoutId);
          this.requests.delete(requestId);
          reject(
            publishError instanceof Error
              ? publishError
              : new Error(String(publishError)),
          );
        });
    });

    return requestSchemas[type].output.parse(output) as O;
  }
}
