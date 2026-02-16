import assert from "node:assert";
import type z4 from "zod/v4";

import type { movieSchema, MovieUpdate } from "@app/common/schemas/movie";
import type { TranscodingUpdate } from "@app/common/schemas/transcodings";
import type { Movie, Prisma, Upload } from "@app/db";
import { KnownError } from "@app/common/errors";
import { db, MediaType } from "@app/db";

import { TmdbService } from "./tmdb";
import { TranscodingService } from "./transcoding";
import { UploadService } from "./upload";

export class MovieService {
  /**
   * Cleans up a movie filename
   * Examples:
   *   "JohnWickChapter2 2017 BDRip x264.mp4" -> "John Wick Chapter 2 (2017)"
   *   "Up2009Movie.BluRay.1080p.mp4" -> "Up (2009)"
   *   "InsideOut.2015.BDRip.x264.mp4" -> "Inside Out (2015)"
   */
  private static cleanupFilename(filename: string): [string, number | null] {
    // Remove file extension
    let name = filename.replace(/\.[^.]+$/, "");

    // Common quality/release indicators to remove
    const qualityPatterns = [
      /\b(BluRay|BDRip|BDRemux|WEBRip|WEB-DL|HDRip|DVDRip|DVDSCR|CAM|TS)\b/gi,
      /\b(1080p|720p|2160p|4K|8K|UHD|HD|SD)\b/gi,
      /\b(x264|x265|H264|H265|HEVC|AVC|XviD|DivX)\b/gi,
      /\b(AAC|AC3|DTS|ATMOS|TrueHD|DD5\.1|MP3)\b/gi,
      /\b(PROPER|REPACK|INTERNAL|LIMITED|UNRATED|EXTENDED|DIRECTORS\.CUT|DC)\b/gi,
      /\b(REMUX|10bit|8bit)\b/gi,
      /\b(HDR|HDR10)\b/gi,
      /\[.*?\]/g, // Remove anything in brackets
      /\((?!\d{4}\))[^)]*\)/g, // Remove parentheses that don't contain a year
    ];

    // Extract year (4 digits between 1900-2099)
    const yearRegex = /\b(19\d{2}|20\d{2})\b/;
    const yearMatch = yearRegex.exec(name);
    const year = yearMatch ? yearMatch[1] : null;

    // Remove quality indicators
    qualityPatterns.forEach((pattern) => {
      name = name.replace(pattern, " ");
    });

    // Remove year from the name (we'll add it back at the end)
    if (year) {
      name = name.replace(new RegExp(`\\b${year}\\b`, "g"), " ");
    }

    // Replace dots, underscores, and hyphens with spaces
    name = name.replace(/[._-]/g, " ");

    // Add spaces before capital letters (for camelCase)
    name = name.replace(/([a-z])([A-Z])/g, "$1 $2");

    // Add spaces before numbers that follow letters
    name = name.replace(/([a-zA-Z])(\d)/g, "$1 $2");

    // Remove extra whitespace and trim
    name = name.replace(/\s+/g, " ").trim();

    // Capitalize first letter of each word
    name = name
      .split(" ")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" ");

    return [name, year ? parseInt(year) : null];
  }

  static async create(upload: Upload) {
    let [altTitle, year] = this.cleanupFilename(upload.filename);
    let tmdbId = null;
    let tmdbGenresIds: number[] = [];

    const tmdbMovies = await TmdbService.searchMovies(
      altTitle,
      "en-US",
      year ?? undefined,
    );

    if (tmdbMovies[0]) {
      tmdbId = tmdbMovies[0].id;
      tmdbGenresIds = tmdbMovies[0].genreIds;
      altTitle = tmdbMovies[0].title;
      year = tmdbMovies[0].releaseDate
        ? new Date(tmdbMovies[0].releaseDate).getFullYear()
        : null;
    }

    const movie = await db.movie.create({
      data: {
        altTitle,
        year,
        tmdbId,
        tmdbGenresIds,
        uploadId: upload.id,
      },
    });

    await this.createDefaultTranscodings(movie, upload);

    return movie;
  }

  private static async createDefaultTranscodings(movie: Movie, upload: Upload) {
    function getVideoQualityLabel(height: number, isHdr: boolean): string {
      const parts = [""];

      if (height <= 480) parts.push("SD");
      else if (height <= 720) parts.push("HD");
      else if (height <= 1080) parts.push("FullHD");
      else if (height <= 1440) parts.push("2K");
      else if (height <= 2160) parts.push("4K");
      else if (height <= 2880) parts.push("5K");
      else if (height <= 3240) parts.push("6K");
      else if (height <= 4320) parts.push("8K");

      if (isHdr) parts.push("HDR");

      return parts.join(" ");
    }

    function getAudioQualityLabel(
      name: string,
      channels: number,
      audioNormalize: boolean,
    ): string {
      const parts = [];

      if (channels === 1) {
        parts.push("Mono");
      } else if (channels === 2) {
        parts.push("Stereo");
      } else if (channels === 6) {
        parts.push("5.1");
      } else if (channels === 8) {
        parts.push("7.1");
      } else {
        parts.push(`${channels} channels`);
      }

      // Add normalization indicator
      if (audioNormalize) {
        parts.push("Normalized");
      }

      return parts.join(", ");
    }

    // Separate video and audio streams for processing
    const videoStreams = upload.streams.filter(
      (s) => s.type === MediaType.VIDEO,
    );
    const audioStreams = upload.streams.filter(
      (s) => s.type === MediaType.AUDIO,
    );
    const subtitlesStreams = upload.streams.filter(
      (s) => s.type === MediaType.SUBTITLES,
    );

    // Process video streams with quality presets
    const videoTranscodings: TranscodingUpdate[] = videoStreams.flatMap(
      (stream) => {
        assert(stream.width && stream.height);
        const transcodings: TranscodingUpdate[] = [];

        const sourceWidth = stream.width;
        const sourceHeight = stream.height;

        // Calculate aspect ratio from source
        const aspectRatio = sourceWidth / sourceHeight;

        // Calculate the total pixel count to determine source resolution class
        const sourcePixels = sourceWidth * sourceHeight;

        // Define quality levels based on pixel count (works for any aspect ratio)
        // Reference: 16:9 equivalents for context
        const qualityLevels = [
          {
            name: "4K",
            minSourcePixels: 3840 * 1600, // ~6.1M (4K at 21:9 or wider)
            targetHeight: 2160,
            bitrate: 15_000_000,
          },
          {
            name: "FullHD",
            minSourcePixels: 1920 * 800, // ~1.5M (1080p at 21:9 or wider)
            targetHeight: 1080,
            bitrate: 7_000_000,
          },
          {
            name: "HD",
            minSourcePixels: 0, // Always include as minimum
            targetHeight: 720,
            bitrate: 4_000_000,
          },
        ];

        // Determine which quality levels the source can produce (no upscaling)
        const applicablePresets = qualityLevels
          .filter((level) => sourcePixels >= level.minSourcePixels)
          .map((level) => {
            // Calculate target height: use the smaller of level target or source height
            const targetHeight = Math.min(level.targetHeight, sourceHeight);
            const targetWidth = Math.round(targetHeight * aspectRatio);

            return {
              name: level.name,
              width: targetWidth & ~1, // Ensure even
              height: targetHeight & ~1, // Ensure even
              bitrate: level.bitrate,
            };
          })
          // Remove duplicates (can happen if source is smaller than reference)
          .filter((preset, index, arr) => {
            return (
              index ===
              arr.findIndex(
                (p) => p.width === preset.width && p.height === preset.height,
              )
            );
          });

        // Create SDR variants for all applicable presets
        for (const preset of applicablePresets) {
          transcodings.push({
            id: crypto.randomUUID(),
            name: getVideoQualityLabel(preset.height, false),
            inputIndex: stream.index,
            type: stream.type,
            language: stream.language,
            settings: {
              codec: "h264",
              width: preset.width,
              height: preset.height,
              bitrate: preset.bitrate,
              hdrToSdr: stream.isHdr ? true : false,
            },
          });
        }

        // If source is HDR, create additional HDR variants (no tone mapping)
        if (stream.isHdr) {
          for (const preset of applicablePresets) {
            transcodings.push({
              id: crypto.randomUUID(),
              name: getVideoQualityLabel(preset.height, true),
              inputIndex: stream.index,
              type: stream.type,
              language: stream.language,
              settings: {
                codec: "h264",
                width: preset.width,
                height: preset.height,
                bitrate: preset.bitrate,
                hdrToSdr: false,
              },
            });
          }
        }

        return transcodings;
      },
    );

    // Process audio streams with advanced logic
    const audioTranscodings: TranscodingUpdate[] = [];

    // Group audio streams by language
    const audioByLanguage = new Map<string, typeof audioStreams>();
    for (const stream of audioStreams) {
      const lang = stream.language;
      if (!audioByLanguage.has(lang)) {
        audioByLanguage.set(lang, []);
      }
      const langStreams = audioByLanguage.get(lang);
      if (langStreams) {
        langStreams.push(stream);
      }
    }

    // Process each language group
    for (const [_language, streams] of audioByLanguage) {
      // Check if this language has a native 2-channel track
      const hasStereoTrack = streams.some((s) => s.channels === 2);

      for (const stream of streams) {
        // 1. Standard AAC transcode (keep original channels)
        audioTranscodings.push({
          id: crypto.randomUUID(),
          name: getAudioQualityLabel(stream.name, stream.channels ?? 0, false),
          inputIndex: stream.index,
          type: stream.type,
          language: stream.language,
          settings: {
            codec: "aac",
            audioChannels: stream.channels,
            audioNormalize: false,
          },
        });

        // 2. Normalized variant
        audioTranscodings.push({
          id: crypto.randomUUID(),
          name: getAudioQualityLabel(stream.name, stream.channels ?? 0, true),
          inputIndex: stream.index,
          type: stream.type,
          language: stream.language,
          settings: {
            codec: "aac",
            audioChannels: stream.channels,
            audioNormalize: true,
          },
        });

        // 3. If this language doesn't have a stereo track and this stream has more than 2 channels,
        //    create downmix variants
        if (!hasStereoTrack && stream.channels && stream.channels > 2) {
          // Downmix to stereo
          audioTranscodings.push({
            id: crypto.randomUUID(),
            name: getAudioQualityLabel(stream.name, 2, false),
            inputIndex: stream.index,
            type: stream.type,
            language: stream.language,
            settings: {
              codec: "aac",
              audioChannels: 2,
              audioNormalize: false,
            },
          });

          // Downmix to stereo + normalized
          audioTranscodings.push({
            id: crypto.randomUUID(),
            name: getAudioQualityLabel(stream.name, 2, true),
            inputIndex: stream.index,
            type: stream.type,
            language: stream.language,
            settings: {
              codec: "aac",
              audioChannels: 2,
              audioNormalize: true,
            },
          });
        }
      }
    }

    // Deduplicate audio transcodings
    // Two transcodings are duplicates if they have the same:
    // - language (from input stream)
    // - channels (output)
    // - codec (output)
    // - audioNormalize setting
    const audioDeduped: TranscodingUpdate[] = [];
    const seen = new Set<string>();

    for (const transcoding of audioTranscodings) {
      const inputStream = upload.streams.find(
        (s) => s.index === transcoding.inputIndex,
      );
      if (!inputStream) continue;

      const key = `${inputStream.language}-${transcoding.settings.audioChannels ?? inputStream.channels}-${transcoding.settings.codec}-${transcoding.settings.audioNormalize ?? false}`;

      if (!seen.has(key)) {
        seen.add(key);
        audioDeduped.push(transcoding);
      }
    }

    // Process subtitles
    const subtitlesTranscodings: TranscodingUpdate[] = subtitlesStreams.map(
      (stream) => ({
        id: crypto.randomUUID(),
        name: stream.name,
        inputIndex: stream.index,
        type: stream.type,
        language: stream.language,
        settings: {
          codec: stream.codec,
        },
      }),
    );

    // Combine all transcodings
    const allTranscodings = [
      ...videoTranscodings,
      ...audioDeduped,
      ...subtitlesTranscodings,
    ];

    await TranscodingService.update(movie.id, allTranscodings);
  }

  static getMovies(
    options: z4.infer<typeof movieSchema.api.getMany.input.query>,
  ) {
    const {
      skip,
      limit,
      search,
      tmdbGenresIds,
      sortBy,
      sortOrder,
      year,
      published,
    } = options;
    const where: Prisma.MovieWhereInput = { AND: [] };
    assert(Array.isArray(where.AND));

    if (search) {
      where.AND.push({
        altTitle: {
          contains: search,
          mode: "insensitive",
        },
      });
    }

    if (tmdbGenresIds) {
      if (tmdbGenresIds.length) {
        where.AND.push({
          tmdbGenresIds: {
            hasSome: tmdbGenresIds,
          },
        });
      } else {
        where.AND.push({
          tmdbGenresIds: {
            equals: [],
          },
        });
      }
    }

    if (year) {
      where.AND.push({
        year: {
          equals: year,
        },
      });
    }

    if (published !== null) {
      if (published) {
        where.AND.push({ publishedAt: { isSet: true } });
      } else {
        where.AND.push({
          OR: [
            { publishedAt: { isSet: false } },
            { publishedAt: { equals: null } },
          ],
        });
      }
    }

    const orderBy: Prisma.MovieOrderByWithRelationInput[] = [];

    if (sortBy) {
      orderBy.push({
        [sortBy]: sortOrder === "asc" ? "asc" : "desc",
      });
    }

    return db.movie.findMany({
      where,
      skip,
      take: limit,
      orderBy: orderBy.length > 0 ? orderBy : undefined,
    });
  }

  static async displayableSections() {
    const [unpublishedMovies, genres, hasNoGenreMovies, hasRecentlyPublished] =
      await Promise.all([
        db.movie
          .findFirst({
            where: {
              OR: [
                { publishedAt: { isSet: false } },
                { publishedAt: { equals: null } },
              ],
            },
            select: { id: true },
          })
          .then((result) => !!result),
        db.movie
          .aggregateRaw({
            pipeline: [
              { $match: { publishedAt: { $ne: null } } },
              { $unwind: "$tmdbGenresIds" },
              { $group: { _id: "$tmdbGenresIds" } },
            ],
          })
          .then((resultAny) => {
            const result = resultAny as unknown as { _id: number }[];
            return result.map((item) => item._id);
          }),
        db.movie
          .findFirst({
            where: {
              publishedAt: { not: null },
              tmdbGenresIds: { equals: [] },
            },
            select: { id: true },
          })
          .then((result) => !!result),
        db.movie
          .findFirst({
            where: {
              publishedAt: { not: null },
            },
            select: { id: true },
          })
          .then((result) => !!result),
      ]);

    return {
      unpublishedMovies,
      genres,
      hasNoGenreMovies,
      hasRecentlyPublished,
    };
  }

  static getAvailableYears() {
    return db.movie
      .aggregateRaw({
        pipeline: [
          { $match: { publishedAt: { $ne: null } } },
          { $group: { _id: "$year" } },
        ],
      })
      .then((resultAny) => {
        const result = resultAny as unknown as { _id: number }[];
        return result
          .map((item) => item._id)
          .filter(Number)
          .sort((a, b) => b - a);
      });
  }

  static getAvailableGenres() {
    return db.movie
      .aggregateRaw({
        pipeline: [
          { $match: { publishedAt: { $ne: null } } },
          { $unwind: "$tmdbGenresIds" },
          { $group: { _id: "$tmdbGenresIds" } },
        ],
      })
      .then((resultAny) => {
        const result = resultAny as unknown as { _id: number }[];
        return result.map((item) => item._id).filter(Number);
      });
  }

  static async hasNoGenreMovies() {
    const count = await db.movie.count({
      where: {
        publishedAt: { not: null },
        tmdbGenresIds: {
          equals: [],
        },
      },
    });

    return count > 0;
  }

  static async getMovie(id: string) {
    return db.movie.findUniqueOrThrow({ where: { id } });
  }

  static async updateMovie(id: string, userUpdateData: MovieUpdate) {
    const movie = await db.movie.findUniqueOrThrow({ where: { id } });

    const updateData: Prisma.MovieUpdateInput = {
      ...userUpdateData,
    };

    if (!movie.publishedAt && userUpdateData.publishedAt) {
      // Check if there's at least one ready transcoding before publishing
      const movieTranscodings = await db.movieTranscodings.findUnique({
        where: { movieId: id },
      });

      const hasReadyTranscoding =
        movieTranscodings?.transcodings.some(
          (transcoding) => transcoding.ready,
        ) ?? false;

      if (!hasReadyTranscoding) {
        throw new KnownError("NO_READY_TRANSCODING");
      }

      updateData.publishedAt = new Date();
    }

    return db.movie.update({ where: { id }, data: updateData });
  }

  static async deleteMovie(id: string) {
    const movie = await db.movie.findUniqueOrThrow({ where: { id } });
    await TranscodingService.delete(id);
    await db.movie.delete({ where: { id } });
    await UploadService.delete(movie.uploadId);
  }
}
