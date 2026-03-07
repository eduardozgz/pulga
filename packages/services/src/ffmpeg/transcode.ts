import { spawn } from "node:child_process";
import fs, { watch } from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Readable } from "node:stream";

import type { TranscodingSettings, UploadStream } from "@app/db";
import { MediaType } from "@app/db";
import logger from "@app/logger";

import { AsyncQueue } from "../lib/async-queue";
import { getTranscodeParameters } from "./params";

function parseProgressStats(
  progressData: Record<string, string>,
  duration: number,
): {
  percent: number;
  fps: number;
  speed: number;
  currentTime: number;
  totalDuration: number;
} {
  const outTimeUs = parseInt(progressData.out_time_us ?? "0");
  const currentTime = outTimeUs / 1000000;
  const fps = parseFloat(progressData.fps ?? "0");
  const speed = parseFloat(progressData.speed?.replace("x", "") ?? "0");

  const percent = Math.min(100, Math.max(0, (currentTime / duration) * 100));

  return {
    percent,
    fps,
    speed,
    currentTime,
    totalDuration: duration,
  };
}

function removeFileAfterConsumed(stream: Readable, filePath: string) {
  stream.on("close", () => {
    fs.unlink(filePath, () => {
      // File might already be deleted or not exist, ignore
    });
  });
}

export async function* transcode(
  data: Readable,
  uploadStream: UploadStream,
  duration: number,
  parameters: TranscodingSettings,
  signal?: AbortSignal,
  onProgress?: (progress: {
    percent: number;
    fps: number;
    speed: number;
    currentTime: number;
    totalDuration: number;
  }) => void,
): AsyncGenerator<{ filename: string; body: Readable }> {
  const tmpDir = `${os.tmpdir()}/pulga-transcode-ffmpeg-${crypto.randomUUID()}`;
  await fsp.mkdir(tmpDir, { recursive: true });

  const ffmpegArgs = getTranscodeParameters(uploadStream, parameters, tmpDir);

  logger.info(`FFmpeg args: ffmpeg ${ffmpegArgs.join(" ")}`);

  const ffmpeg = spawn("ffmpeg", ffmpegArgs, {
    stdio: ["pipe", "pipe", "pipe"],
    cwd: tmpDir,
  });

  // Handle cancellation
  if (signal) {
    signal.addEventListener("abort", () => {
      ffmpeg.kill("SIGTERM");
    });
  }

  // Capture stderr for debugging
  let stderrOutput = "";

  ffmpeg.on("error", (error) => {
    logger.error("FFmpeg process error:", error);
  });

  ffmpeg.on("close", (code, exitSignal) => {
    logger.info(
      "ffmpeg closed",
      code?.toString() ?? "unknown code",
      exitSignal?.toString() ?? "unknown signal",
    );
    if (code !== 0 && code !== null) {
      logger.error("FFmpeg stderr output: " + stderrOutput);
    }
  });

  // Handle stdin errors (e.g., broken pipe)
  ffmpeg.stdin.on("error", (error) => {
    if ("code" in error && error.code === "EPIPE") {
      logger.warn("FFmpeg stdin closed early (EPIPE)");
    } else {
      logger.error("FFmpeg stdin error:", error);
    }
  });

  data.pipe(ffmpeg.stdin).on("error", (error) => {
    logger.error("Error piping data to FFmpeg:", error);
  });

  // Parse progress from stderr
  let progressData: Record<string, string> = {};
  let lastProgressReport = Date.now();
  const progressThrottleMs = 1000;

  ffmpeg.stderr.on("data", (chunk: Buffer) => {
    const text = chunk.toString();
    stderrOutput += text;
    const lines = text.split("\n");

    for (const line of lines) {
      const trimmedLine = line.trim();
      if (!trimmedLine) continue;

      if (trimmedLine.toLowerCase().includes("error")) {
        logger.error("FFmpeg error:", trimmedLine);
      }

      const [key, ...valueParts] = trimmedLine.split("=");
      if (key && valueParts.length > 0) {
        const value = valueParts.join("=");
        progressData[key.trim()] = value.trim();
      }

      if (trimmedLine.startsWith("progress=")) {
        const now = Date.now();
        if (now - lastProgressReport < progressThrottleMs) continue;
        lastProgressReport = now;

        const progress = parseProgressStats(progressData, duration);

        if (onProgress) {
          onProgress(progress);
        }

        if (progressData.progress === "end") {
          progressData = {};
        }
      }
    }
  });

  if (uploadStream.type === MediaType.SUBTITLES) {
    // For subtitles, wait for FFmpeg to complete and create the m3u8 manually
    await new Promise<void>((resolve, reject) => {
      ffmpeg.on("exit", (code) => {
        if (code !== 0) {
          reject(new Error(`ffmpeg exited with code ${code}`));
        } else {
          resolve();
        }
      });
    });

    // Create a simple HLS playlist that references the VTT file
    const playlistContent = `#EXTM3U
#EXT-X-VERSION:3
#EXT-X-TARGETDURATION:${Math.ceil(duration)}
#EXT-X-PLAYLIST-TYPE:VOD
#EXTINF:${duration.toFixed(6)},
subtitles.vtt
#EXT-X-ENDLIST
`;

    const playlistPath = path.join(tmpDir, "index.m3u8");
    await fsp.writeFile(playlistPath, playlistContent);

    const playlistBody = fs.createReadStream(playlistPath);
    removeFileAfterConsumed(playlistBody, playlistPath);
    yield {
      filename: "index.m3u8",
      body: playlistBody,
    };

    const vttPath = path.join(tmpDir, "subtitles.vtt");
    const vttBody = fs.createReadStream(vttPath);
    removeFileAfterConsumed(vttBody, vttPath);
    yield {
      filename: "subtitles.vtt",
      body: vttBody,
    };

    await fsp.rmdir(tmpDir).catch(logger.error);
  } else {
    // For video/audio, use the file watcher approach
    const segmentQueue = new AsyncQueue<string>();
    const processedFiles = new Set<string>();

    let ffmpegExited = false;

    const expectedFiles = new Set(["index.m3u8", "master.m3u8"]);

    const checkCompletion = () => {
      if (expectedFiles.size === 0 && ffmpegExited) {
        segmentQueue.complete();
      }
    };

    const watcher = watch(tmpDir, (event, filename) => {
      if (event === "rename") {
        if (filename === null) return;
        if (![".m3u8", ".ts"].some((ext) => filename.endsWith(ext))) return;
        if (processedFiles.has(filename)) return;

        const filePath = path.join(tmpDir, filename);
        if (fs.existsSync(filePath)) {
          processedFiles.add(filename);
          segmentQueue.push(filename);

          if (expectedFiles.has(filename)) {
            expectedFiles.delete(filename);
            checkCompletion();
          }
        }
      }
    });

    ffmpeg.on("exit", (code, signal) => {
      if (signal === "SIGTERM") {
        segmentQueue.error(new Error("Transcoding cancelled"));
      } else if (code === 0) {
        ffmpegExited = true;
        checkCompletion();
      } else {
        segmentQueue.error(new Error(`ffmpeg exited with code ${code}`));
      }
    });

    for await (const filename of segmentQueue) {
      const filePath = path.join(tmpDir, filename);
      const body = fs.createReadStream(filePath);
      removeFileAfterConsumed(body, filePath);

      yield {
        filename,
        body,
      };
    }

    watcher.close();
    await fsp.rmdir(tmpDir).catch(logger.error);
  }
}
