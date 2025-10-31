import type { MovieUpdate } from "@app/common/schemas/movie";
import type { PaginationQuery } from "@app/common/schemas/pagination";
import type { Prisma, Upload } from "@app/db";
import { db } from "@app/db";

export class MovieService {
  static async create(upload: Upload) {
    const nameParts = upload.filename.split(".");
    nameParts.pop(); // Remove extension
    const altTitle = nameParts.join(" ");

    return db.movie.create({
      data: {
        altTitle,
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
