import { z } from "zod/v4";

import { MediaType } from "@app/db";
import { redis, Redlock } from "@app/redis";

type RequestType = "probeUpload";

const requestSchemas = {
  probeUpload: {
    input: z.object({
      uploadId: z.string(),
    }),
    output: z.array(
      z.object({
        index: z.number(),
        type: z.enum(MediaType),
      }),
    ),
  },
} as const satisfies Record<
  RequestType,
  {
    input: z.ZodSchema;
    output: z.ZodSchema;
  }
>;

interface InputPayload {
  requestId: string;
  type: RequestType;
  args: unknown;
}

type OutputPayload =
  | {
      requestId: string;
      output: unknown;
    }
  | {
      requestId: string;
      error: unknown;
    };

type GetInput<T extends keyof typeof requestSchemas = RequestType> = z.infer<
  (typeof requestSchemas)[T]["input"]
>;
type GetOutput<T extends keyof typeof requestSchemas = RequestType> = z.infer<
  (typeof requestSchemas)[T]["output"]
>;

export class WorkerService {
  private static initialized = false;
  private static redisRequestChannel = "worker:requests";
  private static redisResponseChannel = "worker:responses";
  private static redisLockRequestKey = "worker:lock-request";
  private static redisLock = new Redlock([redis], {
    driftFactor: 0.01,
    retryCount: 10,
    retryDelay: 1000,
    retryJitter: 1000,
  });
  private static redisPubClient = redis.duplicate();
  private static redisSubClient = redis.duplicate();
  private static timeout = 10000;
  private static requests = new Map<
    string,
    { resolve: (value: unknown) => void; reject: (error: unknown) => void }
  >();

  static async setupServer(handlers: {
    [P in keyof typeof requestSchemas]: (
      args: GetInput<P>,
    ) => Promise<GetOutput<P>> | GetOutput<P>;
  }) {
    if (WorkerService.initialized) return;
    WorkerService.initialized = true;

    await WorkerService.redisSubClient.subscribe(
      WorkerService.redisRequestChannel,
    );

    WorkerService.redisSubClient.on("message", (channel, message) => {
      if (channel !== WorkerService.redisRequestChannel) return;

      const payload = JSON.parse(message) as InputPayload;

      void WorkerService.redisLock
        .acquire([WorkerService.redisLockRequestKey], WorkerService.timeout)
        .then(async (lock) => {
          try {
            const handler = handlers[payload.type] as (
              args: unknown,
            ) => unknown;

            const output = await handler(payload.args);

            await WorkerService.redisPubClient.publish(
              WorkerService.redisResponseChannel,
              JSON.stringify({
                requestId: payload.requestId,
                output,
              }),
            );
          } catch (error) {
            await WorkerService.redisPubClient.publish(
              WorkerService.redisResponseChannel,
              JSON.stringify({
                requestId: payload.requestId,
                error: error instanceof Error ? error.message : String(error),
              }),
            );
          } finally {
            void lock.release();
          }
        });
    });
  }

  static async setupClient() {
    if (this.initialized) return;
    this.initialized = true;

    await WorkerService.redisSubClient.subscribe(
      WorkerService.redisResponseChannel,
    );

    WorkerService.redisSubClient.on("message", (channel, message) => {
      if (channel !== WorkerService.redisResponseChannel) return;

      const payload = JSON.parse(message) as OutputPayload;
      const request = WorkerService.requests.get(payload.requestId);

      if ("output" in payload) {
        request?.resolve(payload.output);
      } else {
        request?.reject(payload.error);
      }
    });
  }

  static async request<
    T extends keyof typeof requestSchemas,
    I extends GetInput<T>,
    O extends GetOutput<T>,
  >(type: T, args: I): Promise<O> {
    await WorkerService.setupClient();

    const requestId = crypto.randomUUID();

    const output: unknown = await new Promise((resolve, reject) => {
      WorkerService.requests.set(requestId, { resolve, reject });

      WorkerService.redisPubClient
        .publish(
          WorkerService.redisRequestChannel,
          JSON.stringify({
            requestId,
            type,
            args,
          }),
        )
        .catch(reject);

      setTimeout(() => {
        WorkerService.requests.delete(requestId);
        reject(new Error("Request timed out"));
      }, WorkerService.timeout);
    });

    return requestSchemas[type].output.parse(output) as O;
  }
}
