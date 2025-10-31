import type { MovieUpdate } from "@app/common/schemas/movie";
import type { PaginationQuery } from "@app/common/schemas/pagination";
import type { Prisma, Upload } from "@app/db";
import { db } from "@app/db";

import { TmdbService } from "./tmdb";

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
    let [altTitle, altYear] = this.cleanupFilename(upload.filename);
    let tmdbId = null;

    const tmdbMovies = await TmdbService.searchMovies(
      altTitle,
      "en-US",
      altYear ?? undefined,
    );

    if (tmdbMovies[0]) {
      tmdbId = tmdbMovies[0].id;
      altTitle = tmdbMovies[0].title;
      altYear = tmdbMovies[0].releaseDate
        ? new Date(tmdbMovies[0].releaseDate).getFullYear()
        : null;
    }

    return db.movie.create({
      data: {
        altTitle,
        altYear,
        tmdbId,
        uploadId: upload.id,
      },
    });
  }

  static async getMovies(options: PaginationQuery) {
    const { page, limit } = options;
    const where: Prisma.MovieWhereInput = { published: true };

    const [data, total] = await Promise.all([
      db.movie.findMany({
        where,
        skip: page * limit,
        take: limit,
      }),
      db.movie.count({ where }),
    ]);

    return {
      data: data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  static async getUnpublishedMovies() {
    return db.movie.findMany({ where: { published: false } });
  }

  static async getMovie(id: string) {
    return db.movie.findUniqueOrThrow({ where: { id } });
  }

  static async updateMovie(id: string, userUpdateData: MovieUpdate) {
    const movie = await db.movie.findUniqueOrThrow({ where: { id } });

    const updateData: Prisma.MovieUpdateInput = {
      ...userUpdateData,
    };

    if (movie.published && !userUpdateData.published) {
      updateData.publishedAt = null;
    }

    if (!movie.published && userUpdateData.published) {
      updateData.publishedAt = new Date();
    }

    return db.movie.update({ where: { id }, data: updateData });
  }

  static async deleteMovie(id: string) {
    return db.movie.delete({ where: { id } });
  }

  static generatePlaylist(_movieId: string, _streamsIds: string[]): string {
    // TODO generate m3u8 master playlist for the movie with the given streams (from <Movie>.transcodings.filter(t => streamsIds.includes(t.id)))
    // if no streamsIds are provided, use all streams and setup adaptive bitrate streaming
    throw new Error("Not implemented");
  }
}
