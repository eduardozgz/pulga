import { randomUUID } from "node:crypto";
import http from "node:http";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { AddressInfo } from "node:net";

export interface Part {
  index: number;
  size: number;
}

/** Read the bytes from start to end (both included) of one part. */
export type ReadPart = (
  index: number,
  start: number,
  end: number,
) => Promise<Readable>;

export interface PartsServer {
  url: string;
  /** The first read that failed after all attempts, if any. */
  readonly error: Error | null;
  close: () => Promise<void>;
}

// Read the storage in small ranges. A slow ffmpeg then never keeps one
// storage connection open and idle for long.
const READ_SIZE = 8 * 1024 * 1024;
const READ_ATTEMPTS = 3;

function parseRange(header: string | undefined, size: number) {
  const match = header ? /^bytes=(\d*)-(\d*)$/.exec(header) : null;
  if (!match) return { start: 0, end: size - 1, partial: false };

  const [, from = "", to = ""] = match;
  if (from === "" && to === "") return null;

  let start: number;
  let end: number;
  if (from === "") {
    start = Math.max(0, size - Number(to));
    end = size - 1;
  } else {
    start = Number(from);
    end = to === "" ? size - 1 : Math.min(Number(to), size - 1);
  }

  if (start > end || start >= size) return null;
  return { start, end, partial: true };
}

/**
 * Serve the parts as one file over HTTP on 127.0.0.1, with Range requests.
 * FFmpeg can seek in this file. It cannot seek in a pipe, and it must seek to
 * read an MP4 file with the index (moov) at the end.
 */
export async function serveParts(
  parts: Part[],
  readPart: ReadPart,
): Promise<PartsServer> {
  const layout: { index: number; start: number; end: number }[] = [];
  let size = 0;
  for (const part of parts) {
    layout.push({ index: part.index, start: size, end: size + part.size });
    size += part.size;
  }

  let error: Error | null = null;

  async function* read(start: number, end: number) {
    let offset = start;
    while (offset <= end) {
      const part = layout.find((p) => offset < p.end);
      if (!part) throw new Error(`No part holds offset ${offset}`);
      const readEnd = Math.min(end, part.end - 1, offset + READ_SIZE - 1);

      // Count only the failures in a row that read nothing
      let failures = 0;
      while (offset <= readEnd) {
        const attemptStart = offset;
        try {
          const body = await readPart(
            part.index,
            offset - part.start,
            readEnd - part.start,
          );
          for await (const chunk of body as AsyncIterable<Buffer>) {
            offset += chunk.length;
            yield chunk;
          }
          if (offset <= readEnd) throw new Error("The read ended early");
        } catch (readError) {
          failures = offset > attemptStart ? 1 : failures + 1;
          if (failures >= READ_ATTEMPTS) {
            error ??=
              readError instanceof Error
                ? readError
                : new Error(String(readError));
            throw readError;
          }
        }
      }
    }
  }

  const path = `/${randomUUID()}`;
  const server = http.createServer((req, res) => {
    if (req.url !== path) {
      res.writeHead(404).end();
      return;
    }

    const range = parseRange(req.headers.range, size);
    if (!range) {
      res.writeHead(416, { "Content-Range": `bytes */${size}` }).end();
      return;
    }

    res.writeHead(range.partial ? 206 : 200, {
      "Accept-Ranges": "bytes",
      "Content-Type": "application/octet-stream",
      "Content-Length": range.end - range.start + 1,
      ...(range.partial && {
        "Content-Range": `bytes ${range.start}-${range.end}/${size}`,
      }),
    });

    if (req.method === "HEAD") {
      res.end();
      return;
    }

    // A failed read sets `error`. A closed connection is a normal seek.
    pipeline(Readable.from(read(range.start, range.end)), res).catch(
      () => undefined,
    );
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const { port } = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${port}${path}`,
    get error() {
      return error;
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
