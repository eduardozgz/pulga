import assert from "node:assert";
import type z4 from "zod/v4";

import type { movieSchema, MovieUpdate } from "@app/common/schemas/movie";
import type { Prisma, Upload, User } from "@app/db";
import { KnownError } from "@app/common/errors";
import { hasPermission, Permission } from "@app/common/permissions";
import { db } from "@app/db";
import logger from "@app/logger";

import { TmdbService } from "./tmdb";
import { TranscodingService } from "./transcoding";
import { UploadService } from "./upload";

type Viewer = Pick<User, "id" | "permissions">;

export class MovieService {
  /**
   * Cleans up a movie filename
   * Examples:
   *   "JohnWickChapter2 2017 BDRip x264.mp4" -> "John Wick Chapter 2 (2017)"
   *   "Up2009Movie.BluRay.1080p.mp4" -> "Up (2009)"
   *   "InsideOut.2015.BDRip.x264.mp4" -> "Inside Out (2015)"
   *   "Tarde.de.Lluvia.2019.mkv" -> "Tarde de Lluvia (2019)"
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

    // Extract year (4 digits between 1900-2099). It can touch letters
    // ("Up2009Movie"), but not digits or a lowercase suffix ("1920x1080").
    // The title can contain a number too ("Blade Runner 2049 2017"),
    // so take the last year that has title text before it.
    const hasText = (s: string) => /[\p{L}\p{N}]/u.test(s);
    const yearMatches = [
      ...name.matchAll(/(?<!\d)(19\d{2}|20\d{2})(?![\da-z])/g),
    ];
    const yearMatch =
      yearMatches.filter((m) => hasText(name.slice(0, m.index))).at(-1) ??
      yearMatches[0];
    const year = yearMatch ? yearMatch[1] : null;

    // Keep the title before the year and drop the rest, like release tags.
    // Keep the text after it when the name starts with the year.
    if (yearMatch) {
      const before = name.slice(0, yearMatch.index);
      name = hasText(before)
        ? before
        : name.slice(yearMatch.index + yearMatch[0].length);
    }

    // Remove quality indicators
    qualityPatterns.forEach((pattern) => {
      name = name.replace(pattern, " ");
    });

    // Replace dots, underscores, hyphens and leftover brackets with spaces
    name = name.replace(/[._()[\]-]/g, " ");

    // Add spaces before capital letters (for camelCase)
    name = name.replace(/([a-z])([A-Z])/g, "$1 $2");

    // Add spaces before numbers that follow letters
    name = name.replace(/([a-zA-Z])(\d)/g, "$1 $2");

    // Remove extra whitespace and trim
    name = name.replace(/\s+/g, " ").trim();

    // The name was only a year, so it is the title ("1917.mkv")
    if (!name && year) return [year, null];

    return [name, year ? parseInt(year) : null];
  }

  static async create(upload: Upload) {
    let [altTitle, year] = this.cleanupFilename(upload.filename);
    let tmdbId = null;
    let tmdbGenresIds: number[] = [];

    // The upload is already complete, so a TMDB error (bad key, outage) must
    // not stop the movie. It keeps the file name data and can be imported later.
    const tmdbMovies = await TmdbService.searchMovies(
      altTitle,
      "en-US",
      year ?? undefined,
    ).catch((error: unknown) => {
      logger.warn(
        `TMDB search failed for upload ${upload.id}, using the file name:`,
        error,
      );
      return [];
    });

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

    return movie;
  }

  // An unpublished movie is for the people who prepare it
  private static visibleTo(user: Viewer): Prisma.MovieWhereInput {
    if (hasPermission(user.permissions, Permission.PROCESSOR)) return {};

    return {
      OR: [{ publishedAt: { not: null } }, { upload: { uploaderId: user.id } }],
    };
  }

  static getMany(
    options: z4.infer<typeof movieSchema.api.getMany.input.query>,
    user: Viewer,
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
    const where: Prisma.MovieWhereInput = { AND: [this.visibleTo(user)] };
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
        where.AND.push({ publishedAt: { not: null } });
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

  static async displayableSections(user: Viewer) {
    const [unpublishedMovies, genres, hasNoGenreMovies, hasRecentlyPublished] =
      await Promise.all([
        db.movie
          .findFirst({
            where: {
              AND: [
                this.visibleTo(user),
                {
                  OR: [
                    { publishedAt: { isSet: false } },
                    { publishedAt: { equals: null } },
                  ],
                },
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

  static async get(id: string, user?: Viewer) {
    const movie = await db.movie.findFirst({
      where: { id, ...(user && this.visibleTo(user)) },
    });
    if (movie) return movie;

    // A movie that does not exist answers 404, a hidden one 403
    await db.movie.findUniqueOrThrow({ where: { id } });
    throw new KnownError("FORBIDDEN");
  }

  static async update(id: string, userUpdateData: MovieUpdate) {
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

  static async delete(id: string) {
    const movie = await db.movie.findUniqueOrThrow({ where: { id } });
    const movieTranscodings = await db.movieTranscodings.findUnique({
      where: { movieId: id },
      select: { transcodings: { select: { id: true } } },
    });

    // Stop running jobs first, so they do not upload segments after the cleanup.
    // Delete the segments before the records, so a failed delete can be retried.
    await TranscodingService.cancelTranscodings(
      id,
      movieTranscodings?.transcodings.map((t) => t.id) ?? [],
    );
    await TranscodingService.deleteAllSegments(id);
    await TranscodingService.delete(id);
    await db.movie.delete({ where: { id } });
    await UploadService.delete(movie.uploadId);
  }
}
