import { spawn } from "node:child_process";
import fs, { watch } from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Readable } from "node:stream";
import { z } from "zod/v4";

import type { TranscodingSettings, UploadStream } from "@app/db";
import { MediaType } from "@app/db";
import logger from "@app/logger";

import { AsyncQueue } from "./lib/async-generator";

const ffprobeOutputSchema = z
  .object({
    streams: z
      .array(
        z.object({
          index: z.number(),
          codec_type: z.string(),
          tags: z
            .object({
              language: z.string().default("eng"),
            })
            .default({ language: "eng" }),
        }),
      )
      .default([]),
  })
  .default({ streams: [] });

export class FfmpegService {
  static async probe(data: Readable): Promise<UploadStream[]> {
    const proc = spawn("ffprobe", [
      ...["-v", "quiet"],
      ...["-print_format", "json"],
      ...["-show_streams"],
      ...["-i", "pipe:"],
    ]);

    data.pipe(proc.stdin).on("error", (err) => {
      // ffprobe closed early; ignore
      if ("code" in err && err.code !== "EPIPE") throw err;
    });

    const array = await proc.stdout.toArray();
    const output = JSON.parse(array.join(""));
    const parsed = ffprobeOutputSchema.parse(output);

    return parsed.streams
      .map((s): UploadStream | null => {
        const index = s.index;
        const codecType = s.codec_type;
        const language = s.tags.language;

        if (codecType === "video")
          return { index, type: MediaType.VIDEO, language };
        if (codecType === "audio")
          return { index, type: MediaType.AUDIO, language };
        if (codecType === "subtitle")
          return { index, type: MediaType.SUBTITLES, language };

        logger.warn(`Unknown codec type: ${codecType} for stream ${index}`);
        return null;
      })
      .filter((x): x is UploadStream => x !== null);
  }

  static getTranscodeParameters(
    uploadStream: UploadStream,
    transcodingSettings: TranscodingSettings,
    tmpDir: string,
  ): string[] {
    const parameters = [
      ...["-i", "pipe:0"],
      ...["-map", `0:${uploadStream.index}`],
      ...["-progress", "pipe:2"],
      ...["-stats_period", "1"],
    ];

    if (uploadStream.type === MediaType.VIDEO) {
      parameters.push(
        "-c",
        "h264_videotoolbox", // TODO support other video codecs, detect best encoder available
      );
      parameters.push("-b", `${transcodingSettings.bitrate ?? 15000000}`);
    } else if (uploadStream.type === MediaType.AUDIO) {
      parameters.push("-c", "aac"); // TODO support other audio codecs
      parameters.push("-b", `${transcodingSettings.bitrate ?? 128000}`);
    }

    // Output parameters
    if (!(uploadStream.type === MediaType.SUBTITLES)) {
      parameters.push("-f", "hls");
      parameters.push("-hls_time", "4");
      parameters.push("-hls_playlist_type", "vod");
      parameters.push("-hls_flags", "temp_file"); // Writes to .tmp first, then renames when complete
      parameters.push("-hls_segment_filename", `${tmpDir}/segment_%03d.ts`);
      parameters.push(`${tmpDir}/index.m3u8`);
    } else {
      parameters.push("-f", "webvtt");
      parameters.push(`${tmpDir}/subtitles.vtt`);
    }

    return parameters;
  }

  static async *transcode(
    data: Readable,
    uploadStream: UploadStream,
    parameters: TranscodingSettings,
    signal?: AbortSignal,
    onProgress?: (progress: {
      percent: number;
      fps?: number;
      speed?: number;
    }) => void,
  ): AsyncGenerator<{ filename: string; body: Readable }> {
    const tmpDir = `${os.tmpdir()}/pulga-transcode-ffmpeg-${crypto.randomUUID()}`;
    await fsp.mkdir(tmpDir, { recursive: true });

    console.log("Transcode parameters:");
    console.log(
      FfmpegService.getTranscodeParameters(
        uploadStream,
        parameters,
        tmpDir,
      ).join("\n"),
    );

    const ffmpeg = spawn(
      "ffmpeg",
      FfmpegService.getTranscodeParameters(uploadStream, parameters, tmpDir),
      { stdio: ["pipe", "pipe", "pipe"], cwd: tmpDir },
    );

    // Handle cancellation
    if (signal) {
      signal.addEventListener("abort", () => {
        ffmpeg.kill("SIGTERM");
      });
    }

    ffmpeg.on("error", (error) => {
      console.error(error);
    });

    ffmpeg.on("close", (code, signal) => {
      console.log("ffmpeg closed", code, signal);
    });

    data.pipe(ffmpeg.stdin);

    // Parse progress from stderr
    if (onProgress) {
      let stderrBuffer = "";
      let lastProgressReport = Date.now();
      const progressThrottleMs = 1000; // Report progress max once per second

      ffmpeg.stderr.on("data", (chunk: Buffer) => {
        stderrBuffer += chunk.toString();
        const lines = stderrBuffer.split("\n");
        stderrBuffer = lines.pop() ?? "";

        // TODO remove
        console.log(lines.join("\n"));

        for (const line of lines) {
          // ffmpeg progress format: key=value
          if (line.includes("out_time_ms=")) {
            const now = Date.now();
            if (now - lastProgressReport < progressThrottleMs) continue;
            lastProgressReport = now;

            const progressData: Record<string, string> = {};
            const progressLines = stderrBuffer.split("\n");
            for (const pLine of progressLines) {
              const [key, value] = pLine.split("=");
              if (key && value) {
                progressData[key.trim()] = value.trim();
              }
            }

            const outTimeUs = parseInt(progressData.out_time_us ?? "0");
            const fps = parseFloat(progressData.fps ?? "0");
            const speed = parseFloat(
              progressData.speed?.replace("x", "") ?? "0",
            );

            onProgress({
              percent: outTimeUs / 1000000,
              fps: fps || undefined,
              speed: speed || undefined,
            });
          }
        }
      });
    }

    if (
      uploadStream.type === MediaType.VIDEO ||
      uploadStream.type === MediaType.AUDIO
    ) {
      const segmentQueue = new AsyncQueue<string>();
      const processedFiles = new Set<string>();

      const watcher = watch(tmpDir, (event, filename) => {
        if (event === "rename") {
          if (filename === null) return;
          if (!filename.endsWith(".ts")) return;
          if (processedFiles.has(filename)) return;

          // Check if file exists before adding to queue
          const filePath = path.join(tmpDir, filename);
          if (fs.existsSync(filePath)) {
            processedFiles.add(filename);
            segmentQueue.push(filename);
          }
        }
      });

      ffmpeg.on("exit", (code, signal) => {
        if (signal === "SIGTERM") {
          segmentQueue.error(new Error("Transcoding cancelled"));
        } else if (code === 0) {
          segmentQueue.complete();
        } else {
          segmentQueue.error(new Error(`ffmpeg exited with code ${code}`));
        }
      });

      // Yield segments as they become available
      for await (const filename of segmentQueue) {
        const filePath = path.join(tmpDir, filename);
        const body = fs.createReadStream(filePath);
        FfmpegService.removeFileAfterConsumed(body, filePath);

        yield {
          filename: filename,
          body,
        };
      }

      watcher.close();

      // Finally, yield the playlist
      const playlistPath = path.join(tmpDir, "index.m3u8");
      const playlistBody = fs.createReadStream(playlistPath);
      FfmpegService.removeFileAfterConsumed(playlistBody, playlistPath);

      yield {
        filename: "index.m3u8",
        body: playlistBody,
      };
    } else {
      await new Promise<void>((resolve, reject) => {
        ffmpeg.on("exit", (code) =>
          code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`)),
        );
      });

      const subtitlePath = path.join(tmpDir, "subtitle.vtt");
      const subtitleBody = fs.createReadStream(subtitlePath);

      FfmpegService.removeFileAfterConsumed(subtitleBody, subtitlePath);

      yield {
        filename: "subtitle.vtt",
        body: subtitleBody,
      };
    }
  }

  static removeFileAfterConsumed(stream: Readable, filePath: string) {
    stream.on("close", () => {
      fs.unlink(filePath, (err) => {
        if (err) {
          // File might already be deleted or not exist, ignore
        }
      });
    });
  }
}
