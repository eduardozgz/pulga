import { spawn } from "node:child_process";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import type { Readable } from "node:stream";

import type { TranscodingSettings, UploadStream } from "@app/db";
import { MediaType } from "@app/db";
import logger from "@app/logger";

import { MPEG_TS_START_SECONDS } from "./constants";
import { getTranscodeParameters } from "./params";

const SEGMENT_SCAN_INTERVAL_MS = 1000;

// The audio of a file is often a few milliseconds longer than a multiple of
// the segment length. FFmpeg then ends the output with a segment of one or
// two frames, which hls.js cannot read, so the playback never ends.
const SHORT_LAST_SEGMENT_SECONDS = 0.05;

/**
 * Remove a last segment shorter than SHORT_LAST_SEGMENT_SECONDS from the
 * playlist, delete its file, and return its file name. It holds nothing that
 * can be heard or seen.
 */
async function dropShortLastSegment(
  playlistPath: string,
): Promise<string | null> {
  const playlist = await fsp.readFile(playlistPath, "utf8");

  const lines = playlist.split("\n");
  const segmentIndexes = lines.flatMap((line, index) =>
    line.trim().endsWith(".ts") ? [index] : [],
  );
  const last = segmentIndexes.at(-1);
  const before = segmentIndexes.at(-2);
  if (last === undefined || before === undefined) return null;

  const extinf = lines.findIndex(
    (line, index) =>
      index > before && index < last && line.startsWith("#EXTINF:"),
  );
  const seconds = parseFloat(lines[extinf]?.slice("#EXTINF:".length) ?? "");
  const filename = lines[last]?.trim();
  if (
    filename === undefined ||
    extinf === -1 ||
    !(seconds < SHORT_LAST_SEGMENT_SECONDS)
  ) {
    return null;
  }

  lines.splice(extinf, last - extinf + 1);
  await fsp.writeFile(playlistPath, lines.join("\n"));
  // An earlier scan can have uploaded and removed it already
  await fsp.rm(path.join(path.dirname(playlistPath), filename), {
    force: true,
  });
  return filename;
}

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
  // FFmpeg writes "N/A" before the first output; NaN would become null in JSON
  const number = (value: string | undefined) => {
    const parsed = parseFloat(value?.replace("x", "") ?? "0");
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const currentTime = number(progressData.out_time_us) / 1000000;
  const fps = number(progressData.fps);
  const speed = number(progressData.speed);

  const percent = Math.min(100, Math.max(0, (currentTime / duration) * 100));

  return {
    percent,
    fps,
    speed,
    currentTime,
    totalDuration: duration,
  };
}

// Lines that FFmpeg writes after every failure, whatever the reason
const GENERIC_ERROR =
  /^(Error while opening encoder|Error sending frames to consumers|Task finished with error|Terminating thread with error|Could not open encoder before EOF|Nothing was written into output file|Error opening (input|output) files?\b|Conversion failed|Failed to configure output pad|Error reinitializing filters)/;

/**
 * The reason of a failure in FFmpeg's own words, short enough for the
 * editor: its first error lines, without the generic ones. The command
 * writes the level of each line (-loglevel level+info).
 */
function ffmpegErrorReason(stderr: string): string {
  const reasons = stderr.split("\n").flatMap((line) => {
    const match = /\[(?:error|fatal)\] (.*)/.exec(line);
    const text = match?.[1]?.trim();
    return text && !GENERIC_ERROR.test(text) ? [text] : [];
  });
  return reasons.slice(0, 2).join("; ").slice(0, 300);
}

function ffmpegExitError(code: number | null, stderr: string): Error {
  const reason = ffmpegErrorReason(stderr);
  return new Error(
    `ffmpeg exited with code ${code}${reason ? `: ${reason}` : ""}`,
  );
}

function removeFileAfterConsumed(stream: Readable, filePath: string) {
  stream.on("close", () => {
    fs.unlink(filePath, () => {
      // File might already be deleted or not exist, ignore
    });
  });
}

export async function* transcode(
  input: string,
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

  const ffmpegArgs = getTranscodeParameters(
    input,
    uploadStream,
    parameters,
    tmpDir,
  );

  logger.info(`FFmpeg args: ffmpeg ${ffmpegArgs.join(" ")}`);

  const ffmpeg = spawn("ffmpeg", ffmpegArgs, {
    stdio: ["ignore", "pipe", "pipe"],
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
    // ffmpeg exits with code 255 after the SIGTERM of a cancel
    if (code !== 0 && code !== null && !signal?.aborted) {
      logger.error("FFmpeg stderr output: " + stderrOutput);
    }
  });

  // Parse progress from stderr
  let progressData: Record<string, string> = {};
  let lastProgressReport = Date.now();
  let lastProgress = parseProgressStats({}, duration);
  const progressThrottleMs = 1000;

  ffmpeg.stderr.on("data", (chunk: Buffer) => {
    const text = chunk.toString();
    stderrOutput += text;
    const lines = text.split("\n");

    for (const line of lines) {
      const trimmedLine = line.trim();
      if (!trimmedLine) continue;

      if (trimmedLine.toLowerCase().includes("error")) {
        logger.error(`FFmpeg error: ${trimmedLine}`);
      }

      const [key, ...valueParts] = trimmedLine.split("=");
      if (key && valueParts.length > 0) {
        const value = valueParts.join("=");
        progressData[key.trim()] = value.trim();
      }

      if (trimmedLine.startsWith("progress=")) {
        const now = Date.now();
        // The last block always counts: a fast job ends within a second of
        // the block before it
        if (
          progressData.progress !== "end" &&
          now - lastProgressReport < progressThrottleMs
        ) {
          continue;
        }
        lastProgressReport = now;

        const progress = parseProgressStats(progressData, duration);
        lastProgress = progress;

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
          reject(ffmpegExitError(code, stderrOutput));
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
    // The video and audio segments start at MPEG_TS_START_SECONDS, not at 0.
    // This header gives the player that relation. Without it, the player
    // shows each cue that much too early. The clock has 90 000 steps a second.
    const vtt = await fsp.readFile(vttPath, "utf8");
    await fsp.writeFile(
      vttPath,
      vtt.replace(
        /^(\uFEFF?WEBVTT[^\n]*\n)/,
        `$1X-TIMESTAMP-MAP=MPEGTS:${Math.round(MPEG_TS_START_SECONDS * 90_000)},LOCAL:00:00:00.000\n`,
      ),
    );
    const vttBody = fs.createReadStream(vttPath);
    removeFileAfterConsumed(vttBody, vttPath);
    yield {
      filename: "subtitles.vtt",
      body: vttBody,
    };

    await fsp.rmdir(tmpDir).catch(logger.error);
  } else {
    // With -hls_flags temp_file, ffmpeg gives each file its final name only
    // when the file is complete. In VOD mode it writes the playlists once, at
    // the end. Scan the directory: fs.watch can lose events under load.
    const exit = new Promise<{
      code: number | null;
      signal: NodeJS.Signals | null;
    }>((resolve) => {
      ffmpeg.once("exit", (code, exitSignal) =>
        resolve({ code, signal: exitSignal }),
      );
    });
    const uploadedSegments = new Set<string>();

    try {
      let exited = false;
      while (!exited) {
        exited = await Promise.race([
          exit.then(() => true),
          sleep(SEGMENT_SCAN_INTERVAL_MS, false),
        ]);

        if (exited) {
          const { code, signal: exitSignal } = await exit;
          // ffmpeg can exit with code 255 when it gets SIGTERM
          if (signal?.aborted || exitSignal === "SIGTERM") {
            throw new Error("Transcoding cancelled");
          }
          if (code !== 0) {
            throw ffmpegExitError(code, stderrOutput);
          }
          // FFmpeg writes its last progress also when it fails, so 100 % is
          // known only here. The last output time can be a little under the
          // duration of the file.
          onProgress?.({ ...lastProgress, percent: 100 });
          const dropped = await dropShortLastSegment(
            path.join(tmpDir, "index.m3u8"),
          );
          if (dropped) {
            logger.info(`Dropped the short last segment ${dropped}`);
          }
        }

        const filenames = (await fsp.readdir(tmpDir))
          .filter((f) => f.endsWith(".ts") && !uploadedSegments.has(f))
          .sort();
        for (const filename of filenames) {
          const filePath = path.join(tmpDir, filename);
          if ((await fsp.stat(filePath)).size === 0) {
            throw new Error(`ffmpeg wrote an empty segment: ${filename}`);
          }
          uploadedSegments.add(filename);

          const body = fs.createReadStream(filePath);
          removeFileAfterConsumed(body, filePath);
          yield {
            filename,
            body,
          };
        }
      }

      // Upload the playlists last, and only when every segment they list is
      // uploaded. Then a player never sees a missing segment.
      const playlist = await fsp.readFile(
        path.join(tmpDir, "index.m3u8"),
        "utf8",
      );
      const lines = playlist.split("\n").map((line) => line.trim());
      const segments = lines.filter((line) => line.endsWith(".ts"));
      const playlistDuration = lines
        .filter((line) => line.startsWith("#EXTINF:"))
        .reduce((sum, line) => sum + parseFloat(line.slice(8)), 0);
      if (
        segments.length === 0 ||
        !(playlistDuration > 0) ||
        segments.some((segment) => !uploadedSegments.has(segment))
      ) {
        throw new Error("ffmpeg wrote an incomplete playlist");
      }

      for (const filename of ["index.m3u8", "master.m3u8"]) {
        const filePath = path.join(tmpDir, filename);
        const body = fs.createReadStream(filePath);
        removeFileAfterConsumed(body, filePath);
        yield {
          filename,
          body,
        };
      }
    } finally {
      if (ffmpeg.exitCode === null && ffmpeg.signalCode === null) {
        ffmpeg.kill("SIGTERM");
        await exit;
      }
      await fsp
        .rm(tmpDir, { recursive: true, force: true })
        .catch(logger.error);
    }
  }
}
