import type { AvailableLanguage } from "tmdb-ts";
import { TMDB } from "tmdb-ts";
import { z } from "zod/v4";

import { tmdbSchema } from "@app/common/schemas/tmdb";
import logger from "@app/logger";
import { redis } from "@app/redis";

import { env } from "../env";

const configurationSchema = z
  .object({
    images: z.object({
      base_url: z.string(),
      secure_base_url: z.string(),
      backdrop_sizes: z.array(z.string()),
      logo_sizes: z.array(z.string()),
      poster_sizes: z.array(z.string()),
      profile_sizes: z.array(z.string()),
      still_sizes: z.array(z.string()),
    }),
    change_keys: z.array(z.string()),
  })
  .transform((data) => ({
    images: {
      baseUrl: data.images.base_url,
      secureBaseUrl: data.images.secure_base_url,
      backdropSizes: data.images.backdrop_sizes,
      logoSizes: data.images.logo_sizes,
      posterSizes: data.images.poster_sizes,
      profileSizes: data.images.profile_sizes,
      stillSizes: data.images.still_sizes,
    },
    changeKeys: data.change_keys,
  }));

export class TmdbService {
  private static readonly client = new TMDB(env.TMDB_API_KEY);
  private static readonly CACHE_TTL = 60 * 60 * 24 * 30; // 30 days (1 month) in seconds

  /**
   * Get TMDB configuration (cached)
   */
  private static async getConfig() {
    const cacheKey = "tmdb:config";

    // Try to get from cache
    const cached = await redis.get(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached);
      // Validate cached data with Zod
      const validated = configurationSchema.parse(parsed);
      return validated;
    }

    // Fetch from TMDB
    const config = await this.client.configuration.getApiConfiguration();

    // Cache the result
    await redis.set(cacheKey, JSON.stringify(config), "EX", this.CACHE_TTL);

    // Transform and return
    return configurationSchema.parse(config);
  }

  /**
   * Construct a poster URL with the desired width
   */
  private static async constructImageUrl(
    path: string | null,
    type: "poster" | "backdrop",
    targetWidth = 300,
  ): Promise<string | null> {
    if (!path) return null;

    const config = await this.getConfig();
    const { secureBaseUrl, posterSizes, backdropSizes } = config.images;

    const typeSizes = type === "backdrop" ? backdropSizes : posterSizes;

    // Find the closest size to the target width
    // Sizes are typically: ["w92", "w154", "w185", "w342", "w500", "w780", "original"]
    const sizes = typeSizes
      .filter((size) => size !== "original")
      .map((size) => ({
        size,
        width: parseInt(size.replace("w", "")),
      }))
      .sort((a, b) => a.width - b.width);

    const closestSize =
      sizes.find((s) => s.width >= targetWidth)?.size ??
      sizes[sizes.length - 1]?.size ??
      "original";

    return `${secureBaseUrl}${closestSize}${path}`;
  }

  /**
   * Get movie genres for a specific language
   */
  static async getGenres(language: AvailableLanguage = "en-US") {
    const cacheKey = `tmdb:genres:${language}`;

    // Try to get from cache
    const cached = await redis.get(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached);
      // Validate cached data with Zod
      const validated = tmdbSchema.api.getGenres.output.parse(parsed);
      return validated;
    }

    // Fetch from TMDB
    const response = await this.client.genres.movies({
      language,
    });

    // Cache the result
    await redis.set(
      cacheKey,
      JSON.stringify(response.genres),
      "EX",
      this.CACHE_TTL,
    );

    return response.genres;
  }

  /**
   * Search for movies by text query
   */
  static async searchMovies(
    query: string,
    language: AvailableLanguage = "en-US",
  ) {
    const cacheKey = `tmdb:search:${language}:${query}`;

    // Try to get from cache
    const cached = await redis.get(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached);
      // Validate cached data with Zod
      const validated = tmdbSchema.api.searchMovies.output.parse(parsed);
      return validated;
    }

    // Fetch from TMDB
    const response = await this.client.search.movies({
      query,
      language: language,
      include_adult: false,
    });

    // Simplify and construct full poster URLs
    const results = await Promise.all(
      response.results.map(async (movie) => ({
        id: movie.id,
        title: movie.title,
        overview: movie.overview || null,
        releaseDate: movie.release_date || null,
        posterUrl: await this.constructImageUrl(movie.poster_path, "poster"),
        backdropUrl: await this.constructImageUrl(
          movie.backdrop_path,
          "backdrop",
          800,
        ),
        genreIds: movie.genre_ids,
      })),
    );

    // Cache the result
    await redis.set(cacheKey, JSON.stringify(results), "EX", this.CACHE_TTL);

    return results;
  }

  /**
   * Get detailed movie information by TMDB ID
   */
  static async getMovieDetails(
    tmdbId: number,
    language: AvailableLanguage = "en-US",
  ) {
    const cacheKey = `tmdb:movie:${tmdbId}:${language}`;

    // Try to get from cache
    const cached = await redis.get(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached);
      // Validate cached data with Zod
      const validated = tmdbSchema.api.getMovieDetails.output.parse(parsed);
      return validated;
    }

    // Fetch from TMDB
    const movie = await this.client.movies.details(tmdbId, [], language);

    // Extract year from release date
    const year = movie.release_date
      ? new Date(movie.release_date).getFullYear()
      : null;

    // Get genre names
    const genres = movie.genres.map((g) => g.name);

    // Construct result
    const result = {
      id: movie.id,
      title: movie.title,
      overview: movie.overview || null,
      releaseDate: movie.release_date || null,
      year,
      genres,
      posterUrl: await this.constructImageUrl(
        movie.poster_path ?? null,
        "poster",
      ),
      backdropUrl: await this.constructImageUrl(
        movie.backdrop_path,
        "backdrop",
      ),
    };

    // Cache the result
    await redis.set(cacheKey, JSON.stringify(result), "EX", this.CACHE_TTL);

    return result;
  }

  /**
   * Get detailed movie information for multiple TMDB IDs in bulk
   * Returns a map of tmdbId -> movie details
   * Missing/failed movies will not be included in the result
   */
  static async getMovieDetailsBulk(
    tmdbIds: number[],
    language: AvailableLanguage = "en-US",
  ): Promise<
    Record<number, z.infer<typeof tmdbSchema.api.getMovieDetails.output>>
  > {
    // Remove duplicates
    const uniqueIds = Array.from(new Set(tmdbIds));

    // Check cache first for all IDs
    const cacheKeys = uniqueIds.map((id) => `tmdb:movie:${id}:${language}`);
    const cachedResults = await redis.mget(...cacheKeys);

    const result: Record<
      number,
      z.infer<typeof tmdbSchema.api.getMovieDetails.output>
    > = {};
    const uncachedIds: number[] = [];

    // Process cached results
    for (let i = 0; i < uniqueIds.length; i++) {
      const tmdbId = uniqueIds[i];
      const cached = cachedResults[i];

      if (cached && tmdbId !== undefined) {
        try {
          const parsed = JSON.parse(cached);
          const validated = tmdbSchema.api.getMovieDetails.output.parse(parsed);
          result[tmdbId] = validated;
        } catch {
          // If validation fails, refetch
          uncachedIds.push(tmdbId);
        }
      } else if (tmdbId !== undefined) {
        uncachedIds.push(tmdbId);
      }
    }

    // Fetch uncached movies (with rate limiting consideration)
    if (uncachedIds.length > 0) {
      // Fetch in parallel but with some limit to avoid rate limiting
      const chunkSize = 10; // Process 10 at a time
      for (let i = 0; i < uncachedIds.length; i += chunkSize) {
        const chunk = uncachedIds.slice(i, i + chunkSize);
        const promises = chunk.map(async (tmdbId) => {
          try {
            const details = await this.getMovieDetails(tmdbId, language);
            result[tmdbId] = details;
          } catch (err) {
            // Log error but don't fail the entire request
            logger.error(`Failed to fetch TMDB movie ${tmdbId}:`, err);
          }
        });
        await Promise.all(promises);
      }
    }

    return result;
  }
}
