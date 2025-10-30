import type {
  GetManyMoviesInput,
  MovieUpdate,
} from "@app/common/schemas/movie";
import type { Prisma, Upload } from "@app/db";
import { db } from "@app/db";

export class MovieService {
  static async create(upload: Upload) {
    return db.movie.create({
      data: {
        title: upload.filename,
        uploadId: upload.id,
      },
    });
  }

  static async getMovies(options: GetManyMoviesInput) {
    const { text, categories, year, page, limit } = options;

    const where: Prisma.MovieWhereInput = { published: true };

    if (text) {
      where.title = { contains: text, mode: "insensitive" as const };
    }

    if (categories) {
      where.categories = { hasSome: categories };
    }

    if (year) {
      where.year = year;
    }

    const [data, total] = await Promise.all([
      db.movie.findMany({ where, skip: page * limit, take: limit }),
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

  static async getCategories() {
    const result = await db.movie.aggregateRaw({
      pipeline: [
        { $match: { published: true } },
        { $unwind: "$categories" },
        { $group: { _id: "$categories" } },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, category: "$_id" } },
      ],
    });

    if ("categories" in result) {
      return result.categories as string[];
    } else {
      throw new Error("Invalid result from aggregateRaw");
    }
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
