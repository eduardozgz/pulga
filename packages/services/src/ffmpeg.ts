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

// Text-based subtitle codecs (not bitmap-based)
const TEXT_SUBTITLE_CODECS = new Set([
  "subrip", // SRT
  "ass", // ASS/SSA
  "ssa", // SSA
  "webvtt", // WebVTT
  "mov_text", // MP4 text
  "text", // Generic text
  "srt", // SRT alternative name
  "microdvd", // MicroDVD
  "subviewer", // SubViewer
  "subviewer1", // SubViewer 1.0
]);

const ffprobeOutputSchema = z.object({
  streams: z.array(
    z.object({
      index: z.number(),
      codec_type: z.string(),
      codec_name: z.string().optional(),
      bit_rate: z.coerce.number().optional(),
      width: z.number().optional(),
      height: z.number().optional(),
      channels: z.number().optional(),
      color_space: z.string().optional(),
      color_transfer: z.string().optional(),
      color_primaries: z.string().optional(),
      tags: z.object({
        language: z.string().default("eng"),
        title: z.string().optional(),
      }),
    }),
  ),
  format: z.object({
    duration: z.coerce.number(),
  }),
});

export class FfmpegService {
  static async probe(data: Readable): Promise<{
    streams: UploadStream[];
    duration: number;
  }> {
    const proc = spawn("ffprobe", [
      ...["-v", "quiet"],
      ...["-print_format", "json"],
      ...["-show_streams"],
      ...["-show_format"],
      ...["-i", "pipe:"],
    ]);

    data.pipe(proc.stdin).on("error", (err) => {
      // ffprobe closed early; ignore
      if ("code" in err && err.code !== "EPIPE") throw err;
    });

    const array = await proc.stdout.toArray();
    const output = JSON.parse(array.join(""));
    const parsed = ffprobeOutputSchema.parse(output);

    const streams = parsed.streams
      .map((s): UploadStream | null => {
        const index = s.index;
        const codecType = s.codec_type;
        const codecName = s.codec_name;
        const language = s.tags.language;
        const bitrate = s.bit_rate ?? null;
        const width = s.width ?? null;
        const height = s.height ?? null;
        const channels = s.channels ?? null;

        // Detect HDR based on color transfer and primaries
        // HDR indicators: bt2020/smpte2084 (HDR10), arib-std-b67 (HLG)
        const isHdr =
          s.color_transfer === "smpte2084" || // HDR10
          s.color_transfer === "arib-std-b67" || // HLG
          s.color_primaries === "bt2020"; // Wide color gamut

        if (codecType === "video")
          return {
            index,
            type: MediaType.VIDEO,
            language,
            name:
              s.tags.title ??
              `Video ${codecName ? `(${codecName})` : `Track ${index}`}${isHdr ? " [HDR]" : ""}`,
            codec: codecName ?? null,
            bitrate,
            width,
            height,
            isHdr: isHdr || null,
            channels: null,
          };
        if (codecType === "audio")
          return {
            index,
            type: MediaType.AUDIO,
            language,
            name:
              s.tags.title ??
              `Audio ${language !== "eng" ? `- ${language}` : ""} ${codecName ? `(${codecName})` : `Track ${index}`}${channels ? ` ${channels}ch` : ""}`.trim(),
            codec: codecName ?? null,
            bitrate,
            width: null,
            height: null,
            isHdr: null,
            channels,
          };
        if (codecType === "subtitle") {
          if (!codecName || !TEXT_SUBTITLE_CODECS.has(codecName)) {
            logger.info(
              `Skipping bitmap subtitle codec '${codecName}' for stream ${index}`,
            );
            return null;
          }
          return {
            index,
            type: MediaType.SUBTITLES,
            language,
            name: s.tags.title ?? `Subtitles - ${language}`,
            codec: codecName,
            bitrate: null,
            width: null,
            height: null,
            isHdr: null,
            channels: null,
          };
        }

        logger.warn(`Unknown codec type: ${codecType} for stream ${index}`);
        return null;
      })
      .filter((x): x is UploadStream => x !== null);

    return {
      streams,
      duration: parsed.format.duration,
    };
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
      parameters.push("-c", "libx264"); // TODO support other video codecs
      parameters.push("-preset", "medium"); // Encoding speed: ultrafast, fast, medium, slow, veryslow
      parameters.push("-crf", "23"); // Quality: 18-28 (lower = better quality, 23 is default)

      // Build video filter chain
      const filters: string[] = [];

      // Add scaling if width/height are specified
      if (transcodingSettings.width && transcodingSettings.height) {
        filters.push(
          `scale=${transcodingSettings.width}:${transcodingSettings.height}:flags=lanczos`,
        );
      }

      // Add HDR to SDR tone mapping if requested
      if (transcodingSettings.hdrToSdr) {
        // Proper HDR→SDR tone mapping filter chain
        filters.push(
          "zscale=t=linear:npl=100", // Convert to linear light
          "format=gbrpf32le", // Convert to floating point
          "zscale=p=bt709", // Convert to bt709 color primaries
          "tonemap=tonemap=hable:desat=0", // Apply Hable tone mapping
          "zscale=t=bt709:m=bt709:r=tv", // Set bt709 transfer/matrix
          "format=yuv420p", // Final format
        );
      } else {
        // Keep HDR, just ensure yuv420p for browser compatibility
        filters.push("format=yuv420p");
      }

      parameters.push("-vf", filters.join(","));

      // H.264 profile settings for better compatibility
      parameters.push("-profile:v", "high");
      parameters.push("-level", "4.1");
      parameters.push("-pix_fmt", "yuv420p");
    } else if (uploadStream.type === MediaType.AUDIO) {
      parameters.push("-c", "aac"); // TODO support other audio codecs
      parameters.push("-b", `${transcodingSettings.bitrate ?? 192000}`);

      // Audio channel configuration
      // Only specify -ac if explicitly set, otherwise keep original channel count
      if (transcodingSettings.audioChannels !== null) {
        parameters.push("-ac", `${transcodingSettings.audioChannels}`);
      }

      // Audio normalization (loudnorm filter for EBU R128 standard)
      if (transcodingSettings.audioNormalize) {
        parameters.push("-af", "loudnorm=I=-16:TP=-1.5:LRA=11");
      }
    }

    // Output parameters
    if (uploadStream.type === MediaType.SUBTITLES) {
      // For subtitles, output a single WebVTT file
      // We'll manually create the index.m3u8 that references it
      parameters.push("-f", "webvtt");
      parameters.push(`${tmpDir}/subtitles.vtt`);
    } else {
      // For video/audio, use HLS format with MPEG-TS segments
      parameters.push("-f", "hls");
      parameters.push("-hls_time", "4");
      parameters.push("-hls_playlist_type", "vod");
      parameters.push("-hls_flags", "temp_file"); // Writes to .tmp first, then renames when complete
      parameters.push("-hls_segment_filename", `${tmpDir}/segment_%03d.ts`);

      // This ensures FFmpeg generates a master.m3u8 with proper CODECS attribute
      const streamTypePrefix =
        uploadStream.type === MediaType.VIDEO ? "v" : "a";
      parameters.push("-var_stream_map", `${streamTypePrefix}:0`);
      parameters.push("-master_pl_name", "master.m3u8");
      parameters.push(`${tmpDir}/index.m3u8`);
    }

    return parameters;
  }

  private static parseProgressStats(
    progressData: Record<string, string>,
    duration: number,
  ): {
    percent: number;
    fps: number;
    speed: number;
    currentTime: number;
    totalDuration: number;
  } {
    // Parse progress data
    const outTimeUs = parseInt(progressData.out_time_us ?? "0");
    const currentTime = outTimeUs / 1000000; // Convert microseconds to seconds
    const fps = parseFloat(progressData.fps ?? "0");
    const speed = parseFloat(progressData.speed?.replace("x", "") ?? "0");

    // Calculate percentage if we know total duration
    const percent = Math.min(100, Math.max(0, (currentTime / duration) * 100));

    return {
      percent,
      fps: fps,
      speed: speed,
      currentTime,
      totalDuration: duration,
    };
  }

  static async *transcode(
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

    // Capture stderr for debugging
    let stderrOutput = "";

    ffmpeg.on("error", (error) => {
      logger.error("FFmpeg process error:", error);
    });

    ffmpeg.on("close", (code, signal) => {
      logger.info(
        "ffmpeg closed",
        code?.toString() ?? "unknown code",
        signal?.toString() ?? "unknown signal",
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
    const progressThrottleMs = 1000; // Report progress max once per second

    ffmpeg.stderr.on("data", (chunk: Buffer) => {
      const text = chunk.toString();
      stderrOutput += text; // Capture for debugging
      const lines = text.split("\n");

      for (const line of lines) {
        // ffmpeg progress format: key=value
        const trimmedLine = line.trim();
        if (!trimmedLine) continue;

        // Log FFmpeg errors
        if (trimmedLine.toLowerCase().includes("error")) {
          logger.error("FFmpeg error:", trimmedLine);
        }

        const [key, ...valueParts] = trimmedLine.split("=");
        if (key && valueParts.length > 0) {
          const value = valueParts.join("="); // Handle cases where value contains '='
          progressData[key.trim()] = value.trim();
        }

        // Check if we have a progress update (either continue or end)
        if (trimmedLine.startsWith("progress=")) {
          const now = Date.now();
          if (now - lastProgressReport < progressThrottleMs) continue;
          lastProgressReport = now;

          const progress = FfmpegService.parseProgressStats(
            progressData,
            duration,
          );

          if (onProgress) {
            onProgress(progress);
          }

          // Check if progress is complete
          if (progressData.progress === "end") {
            progressData = {}; // Reset for next run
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

      // Write the playlist
      const playlistPath = path.join(tmpDir, "index.m3u8");
      await fsp.writeFile(playlistPath, playlistContent);

      // Yield the playlist
      const playlistBody = fs.createReadStream(playlistPath);
      FfmpegService.removeFileAfterConsumed(playlistBody, playlistPath);
      yield {
        filename: "index.m3u8",
        body: playlistBody,
      };

      // Yield the VTT file
      const vttPath = path.join(tmpDir, "subtitles.vtt");
      const vttBody = fs.createReadStream(vttPath);
      FfmpegService.removeFileAfterConsumed(vttBody, vttPath);
      yield {
        filename: "subtitles.vtt",
        body: vttBody,
      };
    } else {
      // For video/audio, use the file watcher approach
      const segmentQueue = new AsyncQueue<string>();
      const processedFiles = new Set<string>();

      // Track completion state
      let ffmpegExited = false;

      // Video/audio have both index.m3u8 and master.m3u8
      const expectedFiles = new Set(["index.m3u8", "master.m3u8"]);

      const checkCompletion = () => {
        if (expectedFiles.size === 0 && ffmpegExited) {
          segmentQueue.complete();
        }
      };

      const watcher = watch(tmpDir, (event, filename) => {
        if (event === "rename") {
          if (filename === null) return;
          // Accept .m3u8 and .ts (video/audio segments)
          if (![".m3u8", ".ts"].some((ext) => filename.endsWith(ext))) return;
          if (processedFiles.has(filename)) return;

          // Check if file exists before adding to queue
          const filePath = path.join(tmpDir, filename);
          if (fs.existsSync(filePath)) {
            processedFiles.add(filename);
            segmentQueue.push(filename);

            // Check if this is one of the expected completion files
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
