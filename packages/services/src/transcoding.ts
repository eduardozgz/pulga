import assert, { deepStrictEqual } from "node:assert";
import { setTimeout as sleep } from "node:timers/promises";
import type { Readable } from "node:stream";
import type { z } from "zod/v4";
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
} from "@aws-sdk/client-s3";

import type { TranscodingUpdate } from "@app/common/schemas/transcodings";
import { KnownError } from "@app/common/errors";
import { transcodingProgressSchema } from "@app/common/schemas/transcodings";
import { db, MediaType } from "@app/db";
import { redis } from "@app/redis";

import type { TranscodingJob } from "./transcodingQueue";
import { MovieService } from "./movie";
import { storage } from "./s3";
import {
  getTranscodingJobId,
  getTranscodingQueue,
  TRANSCODING_CANCEL_CHANNEL,
  TRANSCODING_LOCK_MS,
} from "./transcodingQueue";
import { UploadService } from "./upload";

export class TranscodingService {
  static async checkNotFrozen(movieId: string): Promise<void> {
    const movieTranscodings = await db.movieTranscodings.findFirst({
      where: { movieId },
      select: { frozen: true },
    });

    if (movieTranscodings?.frozen) {
      throw new KnownError("TRANSCODINGS_FROZEN");
    }
  }

  static async get(movieId: string) {
    try {
      const transcodings = await db.movieTranscodings.upsert({
        where: { movieId },
        create: { movieId, transcodings: [] },
        update: {},
      });
      return transcodings.transcodings;
    } catch (error) {
      // Two requests can create the record at the same moment. The unique
      // index on movieId refuses the second one, and the record exists then.
      const existing = await db.movieTranscodings.findUnique({
        where: { movieId },
      });
      if (existing) return existing.transcodings;
      throw error;
    }
  }

  static async update(movieId: string, transcodings: TranscodingUpdate[]) {
    await this.checkNotFrozen(movieId);

    // Fetch existing transcodings to preserve ready/readyAt status when settings haven't changed
    const existing = await TranscodingService.get(movieId);
    const existingMap = new Map(existing.map((t) => [t.id, t] as const));

    const transcodingsToCancel: string[] = [];

    // Normalize transcodings to match Prisma's composite type requirements
    // When replacing the entire array, all fields must be explicitly present
    const normalizedTranscodings = transcodings.map((incoming) => {
      const existingTranscoding = existingMap.get(incoming.id);

      // Normalize settings (all fields must be explicit for Prisma composite types)
      const normalizedSettings = {
        bitrate: incoming.settings.bitrate ?? null,
        width: incoming.settings.width ?? null,
        height: incoming.settings.height ?? null,
        codec: incoming.settings.codec,
        hdrToSdr: incoming.settings.hdrToSdr ?? null,
        audioChannels: incoming.settings.audioChannels ?? null,
        audioNormalize: incoming.settings.audioNormalize ?? null,
      };

      // Check if settings have changed using deep equality
      let settingsChanged = false;
      if (existingTranscoding) {
        try {
          deepStrictEqual(normalizedSettings, existingTranscoding.settings);
        } catch {
          settingsChanged = true;
        }
      }

      // If this is an existing transcoding with different settings, cancel the job and reset status.
      // A job that waits or runs would mark the output ready with the old settings.
      if (existingTranscoding && settingsChanged) {
        transcodingsToCancel.push(incoming.id);
      }

      return {
        ...incoming,
        settings: normalizedSettings,
        ready:
          existingTranscoding && !settingsChanged
            ? existingTranscoding.ready
            : false,
        readyAt:
          existingTranscoding && !settingsChanged
            ? existingTranscoding.readyAt
            : null,
      };
    });

    // Cancel jobs for transcodings whose settings changed
    await Promise.all(
      transcodingsToCancel.map((id) => this.cancelTranscoding(movieId, id)),
    );

    // The frozen filter rejects the write if a freeze ran after the check
    await db.movieTranscodings.update({
      where: { movieId, frozen: false },
      data: {
        transcodings: normalizedTranscodings,
      },
    });
  }

  static async delete(movieId: string) {
    // deleteMany: a movie whose transcodings were never opened has no document
    await db.movieTranscodings.deleteMany({
      where: { movieId },
    });
  }

  static async freeze(movieId: string) {
    const movieTranscodings = await db.movieTranscodings.update({
      where: { movieId },
      select: { movie: { select: { uploadId: true } } },
      data: { frozen: true },
    });

    await UploadService.deleteAllParts(movieTranscodings.movie.uploadId);
  }

  static async isFrozen(movieId: string): Promise<boolean> {
    const movieTranscodings = await db.movieTranscodings.findFirst({
      where: { movieId },
      select: { frozen: true },
    });

    return movieTranscodings?.frozen ?? false;
  }

  static async performTranscoding(movieId: string, transcodingId: string) {
    await this.checkNotFrozen(movieId);
    // The queue ignores a job whose id it holds. The cancel returns when the
    // previous run has left the queue.
    await this.cancelTranscoding(movieId, transcodingId);

    // Reset the ready status when re-performing a transcoding
    await db.movieTranscodings.update({
      where: { movieId, frozen: false },
      data: {
        transcodings: {
          updateMany: {
            where: { id: transcodingId },
            data: {
              ready: false,
              readyAt: null,
            },
          },
        },
      },
    });

    await getTranscodingQueue().add(
      "transcode",
      { movieId, transcodingId },
      { jobId: getTranscodingJobId(movieId, transcodingId) },
    );
  }

  static async performTranscodings(movieId: string, transcodingIds: string[]) {
    // The worker reads the job from the saved list, so refuse an id that is
    // not saved instead of letting the job fail there
    const saved = await this.get(movieId);
    if (transcodingIds.some((id) => !saved.some((t) => t.id === id))) {
      throw new KnownError("TRANSCODING_NOT_FOUND");
    }

    for (const id of transcodingIds) {
      await this.performTranscoding(movieId, id);
    }
  }

  static async cancelTranscoding(movieId: string, transcodingId: string) {
    const queue = getTranscodingQueue();
    const jobId = getTranscodingJobId(movieId, transcodingId);
    const job = await queue.getJob(jobId);

    // remove() refuses a running job: only its worker can stop it. A job that
    // has just started can miss the cancel, so it is sent until the job has
    // left the queue. The lock of a worker that died expires, and remove()
    // takes its job then.
    const deadline = Date.now() + TRANSCODING_LOCK_MS + 5000;
    while (job && (await queue.remove(jobId)) === 0) {
      if (Date.now() > deadline) {
        throw new Error("The previous run of this transcoding did not stop");
      }
      await redis.publish(
        TRANSCODING_CANCEL_CHANNEL,
        JSON.stringify({ movieId, transcodingId } satisfies TranscodingJob),
      );
      await sleep(250);
      // A newer run of the output can have the id now
      if ((await queue.getJob(jobId))?.timestamp !== job.timestamp) break;
    }

    await this.clearProgress(movieId, transcodingId);
  }

  static async cancelTranscodings(movieId: string, transcodingIds: string[]) {
    await Promise.all(
      transcodingIds.map((id) => this.cancelTranscoding(movieId, id)),
    );
  }

  static getProgressKey(movieId: string, transcodingId: string) {
    return `movie:${movieId}:transcoding:${transcodingId}:progress`;
  }

  static async updateProgress(
    movieId: string,
    transcodingId: string,
    progress: {
      percent: number;
      fps?: number;
      speed?: number;
      currentTime?: number;
      totalDuration?: number;
    },
  ) {
    const key = this.getProgressKey(movieId, transcodingId);
    await redis.set(
      key,
      JSON.stringify({
        ...progress,
        updatedAt: new Date().toISOString(),
      } satisfies z.infer<typeof transcodingProgressSchema>),
      "EX",
      3600, // Expire after 1 hour
    );
  }

  static async getProgress(movieId: string, transcodingId: string) {
    const key = this.getProgressKey(movieId, transcodingId);
    const data = await redis.get(key);
    if (!data) return null;

    const parsed = transcodingProgressSchema.parse(JSON.parse(data));
    return parsed;
  }

  static async getAllProgress(
    movieId: string,
  ): Promise<Record<string, z.infer<typeof transcodingProgressSchema>>> {
    const transcodings = await this.get(movieId);
    if (transcodings.length === 0) return {};

    const keys = transcodings.map((t) => this.getProgressKey(movieId, t.id));
    const values = await redis.mget(keys);

    const out: Record<string, z.infer<typeof transcodingProgressSchema>> = {};
    await Promise.all(
      transcodings.map(async (t, i) => {
        const raw = values[i];
        if (raw) {
          out[t.id] = transcodingProgressSchema.parse(JSON.parse(raw));
          return;
        }
        // A job in the queue shows as started until it writes its progress.
        // markAsReady sets the ready flag before it clears the progress, so a
        // job that has just ended does not show as started again.
        if (t.ready) return;
        const state = await getTranscodingQueue().getJobState(
          getTranscodingJobId(movieId, t.id),
        );
        if (state !== "unknown") {
          out[t.id] = {
            percent: 0,
            updatedAt: new Date().toISOString(),
            waiting: state !== "active",
          };
        }
      }),
    );
    return out;
  }

  static async clearProgress(movieId: string, transcodingId: string) {
    await redis.del(this.getProgressKey(movieId, transcodingId));
  }

  static async markAsFailed(
    movieId: string,
    transcodingId: string,
    errorMessage: string,
  ) {
    const key = this.getProgressKey(movieId, transcodingId);
    const existing = await this.getProgress(movieId, transcodingId);
    const payload: z.infer<typeof transcodingProgressSchema> = {
      percent: existing?.percent ?? 0,
      fps: existing?.fps,
      speed: existing?.speed,
      currentTime: existing?.currentTime,
      totalDuration: existing?.totalDuration,
      updatedAt: new Date().toISOString(),
      error: errorMessage,
    };
    await redis.set(key, JSON.stringify(payload), "EX", 86_400);
  }

  static async saveSegment(
    movieId: string,
    transcodingId: string,
    filename: string,
    body: Readable,
    abortSignal?: AbortSignal,
  ) {
    await this.checkNotFrozen(movieId);

    // Determine content type based on file extension
    let contentType: string;
    if (filename.endsWith(".m3u8")) {
      contentType = "application/vnd.apple.mpegurl";
    } else if (filename.endsWith(".vtt")) {
      contentType = "text/vtt";
    } else {
      contentType = "video/MP2T";
    }

    await storage.hls.client.send(
      new PutObjectCommand({
        Bucket: storage.hls.bucket,
        Key: TranscodingService.getS3Key(movieId, transcodingId, filename),
        Body: body,
        ContentType: contentType,
      }),
      {
        abortSignal,
      },
    );
  }

  static async markAsReady(movieId: string, transcodingId: string) {
    await this.checkNotFrozen(movieId);

    await db.movieTranscodings.update({
      where: { movieId },
      data: {
        transcodings: {
          updateMany: {
            where: { id: transcodingId },
            data: {
              ready: true,
              readyAt: new Date(),
            },
          },
        },
      },
    });

    await this.clearProgress(movieId, transcodingId);
  }

  static async deleteAllSegments(movieId: string) {
    let continuationToken: string | undefined;

    // A movie can have more objects than one list page holds
    do {
      const listResponse = await storage.hls.client.send(
        new ListObjectsV2Command({
          Bucket: storage.hls.bucket,
          Prefix: `${movieId}/`,
          ContinuationToken: continuationToken,
        }),
      );

      if (listResponse.Contents && listResponse.Contents.length > 0) {
        const deleteResponse = await storage.hls.client.send(
          new DeleteObjectsCommand({
            Bucket: storage.hls.bucket,
            Delete: {
              Objects: listResponse.Contents.map((obj) => ({ Key: obj.Key })),
            },
          }),
        );

        // DeleteObjects reports failed keys in the response, it does not throw
        if (deleteResponse.Errors && deleteResponse.Errors.length > 0) {
          throw new Error(
            `Failed to delete ${deleteResponse.Errors.length} HLS objects of movie ${movieId}`,
          );
        }
      }

      continuationToken = listResponse.NextContinuationToken;
    } while (continuationToken);
  }

  static getS3Key(movieId: string, transcodingId: string, filename: string) {
    return `${movieId}/${transcodingId}/${filename}`;
  }

  static getS3PublicUrl(
    movieId: string,
    transcodingId: string,
    filename: string,
  ) {
    return `${storage.hls.publicBaseUrl}/${TranscodingService.getS3Key(movieId, transcodingId, filename)}`;
  }

  static async generatePlaylist(
    movieId: string,
    transcodingsIds: string[],
  ): Promise<string> {
    const [movie, transcodings] = await Promise.all([
      MovieService.get(movieId),
      TranscodingService.get(movieId),
    ]);
    const upload = await UploadService.get(movie.uploadId);
    const readyTranscodings = transcodings.filter(
      (t) => t.ready && transcodingsIds.includes(t.id),
    );

    let playlist = "#EXTM3U\n#EXT-X-VERSION:3\n";

    // Fetch stream info from each transcoding's master.m3u8
    const streamInfos = await Promise.all(
      readyTranscodings.map(async (transcoding) => {
        try {
          // Get the stream type from the upload streams
          const uploadStream = upload.streams.find(
            (s) => s.index === transcoding.inputIndex,
          );

          // Subtitles don't have master.m3u8, so we handle them separately
          if (uploadStream?.type === MediaType.SUBTITLES) {
            return {
              transcoding,
              streamInfo: null,
              streamType: uploadStream.type,
            };
          }

          // Fetch the master.m3u8 file for video and audio transcodings
          const response = await storage.hls.client.send(
            new GetObjectCommand({
              Bucket: storage.hls.bucket,
              Key: TranscodingService.getS3Key(
                movieId,
                transcoding.id,
                "master.m3u8",
              ),
            }),
          );

          const body = await response.Body?.transformToString();

          if (!body) return null;

          // Parse the #EXT-X-STREAM-INF line
          const streamInfoRegex = /#EXT-X-STREAM-INF:(.+)/;
          const streamInfoMatch = streamInfoRegex.exec(body);
          if (!streamInfoMatch) return null;

          return {
            transcoding,
            streamInfo: streamInfoMatch[1],
            streamType: uploadStream?.type,
          };
        } catch {
          // Skip
          return null;
        }
      }),
    );

    // Separate streams by type
    const audioStreams = streamInfos.filter(
      (info) => info?.streamType === MediaType.AUDIO,
    );

    const subtitleStreams = streamInfos.filter(
      (info) => info?.streamType === MediaType.SUBTITLES,
    );

    const videoStreams = streamInfos.filter(
      (info) => info?.streamType === MediaType.VIDEO,
    );

    // Without video, the first audio output is the stream
    const streams =
      videoStreams.length > 0 ? videoStreams : audioStreams.slice(0, 1);
    if (streams.length === 0) {
      throw new KnownError("NO_PLAYABLE_STREAM");
    }

    // Add audio renditions first
    for (const info of audioStreams) {
      if (!info) continue;
      // Get language and name from upload stream
      const uploadStream = upload.streams.find(
        (s) => s.index === info.transcoding.inputIndex,
      );

      assert(uploadStream);

      const uri = TranscodingService.getS3PublicUrl(
        movieId,
        info.transcoding.id,
        "index.m3u8",
      );
      // The audio of the stream itself has no URI (RFC 8216, 4.3.4.2.1)
      const media = streams.includes(info)
        ? "DEFAULT=YES,AUTOSELECT=YES"
        : `DEFAULT=NO,AUTOSELECT=NO,URI="${uri}"`;
      playlist += `#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="${info.transcoding.name}",LANGUAGE="${uploadStream.language}",${media}\n`;
    }

    // Add subtitle renditions
    for (const info of subtitleStreams) {
      // Get language and name from upload stream
      const uploadStream = upload.streams.find(
        (s) => s.index === info.transcoding.inputIndex,
      );

      assert(uploadStream);

      const uri = TranscodingService.getS3PublicUrl(
        movieId,
        info.transcoding.id,
        "index.m3u8",
      );
      playlist += `#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID="subs",NAME="${info.transcoding.name}",LANGUAGE="${uploadStream.language}",DEFAULT=NO,AUTOSELECT=NO,URI="${uri}"\n`;
    }

    // Add the streams with references to audio and subtitle groups
    for (const info of streams) {
      if (!info?.streamInfo) continue;

      // Build attributes
      const attributes: string[] = [info.streamInfo];
      if (audioStreams.length > 0) {
        attributes.push('AUDIO="audio"');
      }
      if (subtitleStreams.length > 0) {
        attributes.push('SUBTITLES="subs"');
      }

      attributes.push(`NAME="${info.transcoding.name}"`);

      playlist += `#EXT-X-STREAM-INF:${attributes.join(",")}\n`;
      playlist += `${TranscodingService.getS3PublicUrl(movieId, info.transcoding.id, "index.m3u8")}\n`;
    }

    return playlist;
  }
}
