import type z4 from "zod/v4";
import qs from "qs";

import type {
  AppSettings,
  AppSettingsUpdate,
} from "@app/common/schemas/appSettings";
import type { MovieUpdate } from "@app/common/schemas/movie";
import type { PaginatedResponse } from "@app/common/schemas/pagination";
import type {
  GetManyUsersInput,
  User,
  UserUpdate,
} from "@app/common/schemas/user";
import { appSettingsSchema } from "@app/common/schemas/appSettings";
import { movieSchema } from "@app/common/schemas/movie";
import { tmdbSchema } from "@app/common/schemas/tmdb";
import { uploadSchema } from "@app/common/schemas/upload";
import { userSchema } from "@app/common/schemas/user";

import { env } from "~/env";
import { routes } from "~/routes";
import { createMutationBuilder, createQueryBuilder } from "./api-builder";
import { authClient } from "./auth";

const makeQueryParams = (params: Record<string, unknown>) => {
  return qs.stringify(params, { allowEmptyArrays: true });
};

const rawApi = {
  users: {
    list: async (
      options: GetManyUsersInput,
    ): Promise<PaginatedResponse<User>> => {
      const queryParams = makeQueryParams(options);
      const response = await fetch(
        `${env.VITE_BACKEND_BASE_URL}/users?${queryParams}`,
        {
          credentials: "include",
        },
      );
      const json: unknown = await response.json();
      return userSchema.api.list.output.parse(json);
    },

    get: async (id: string): Promise<User> => {
      const response = await fetch(`${env.VITE_BACKEND_BASE_URL}/users/${id}`, {
        credentials: "include",
      });
      const json: unknown = await response.json();
      return userSchema.api.get.output.parse(json);
    },

    update: async (id: string, data: UserUpdate) => {
      return await fetch(`${env.VITE_BACKEND_BASE_URL}/users/${id}`, {
        method: "PUT",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      })
        .then((res) => res.json())
        .then((data) => userSchema.api.update.output.parse(data));
    },

    delete: async (id: string) => {
      await fetch(`${env.VITE_BACKEND_BASE_URL}/users/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
    },

    deleteMe: async () => {
      await fetch(`${env.VITE_BACKEND_BASE_URL}/users/me`, {
        method: "DELETE",
        credentials: "include",
      });
      await authClient.signOut();
      window.location.href = routes.login.$path();
    },
  },

  appSettings: {
    get: async (): Promise<AppSettings> => {
      const response = await fetch(`${env.VITE_BACKEND_BASE_URL}/appsettings`, {
        credentials: "include",
      });
      const json: unknown = await response.json();
      return appSettingsSchema.api.get.output.parse(json);
    },

    update: async (data: AppSettingsUpdate) => {
      return await fetch(`${env.VITE_BACKEND_BASE_URL}/appsettings`, {
        method: "PUT",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      })
        .then((res) => res.json())
        .then((data) => appSettingsSchema.api.update.output.parse(data));
    },
  },

  uploads: {
    create: async (filename: string) => {
      const response = await fetch(
        `${env.VITE_BACKEND_BASE_URL}/uploads?${makeQueryParams({
          filename,
        })}`,
        {
          method: "POST",
          credentials: "include",
        },
      );
      const json: unknown = await response.json();
      return uploadSchema.api.create.output.parse(json);
    },

    get: async (id: string) => {
      const response = await fetch(
        `${env.VITE_BACKEND_BASE_URL}/uploads/${id}`,
        {
          credentials: "include",
        },
      );
      const json: unknown = await response.json();
      return uploadSchema.api.get.output.parse(json);
    },

    uploadPart: async (
      id: string,
      index: number,
      data: Blob,
      sha256sum: string,
      onProgress?: (progress: number) => void,
      abortSignal?: AbortSignal,
    ) => {
      const queryParams = makeQueryParams(
        uploadSchema.api.uploadPart.input.query.parse({
          sha256sum,
        }),
      );

      return new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();

        // Setup abort signal handling
        if (abortSignal) {
          // If already aborted, don't start
          if (abortSignal.aborted) {
            reject(new Error("Upload was aborted"));
            return;
          }

          // Listen for abort signal
          abortSignal.addEventListener("abort", () => {
            xhr.abort();
          });
        }

        // Setup progress tracking
        xhr.upload.addEventListener("progress", (event) => {
          if (event.lengthComputable && onProgress) {
            const progress = (event.loaded / event.total) * 100;
            onProgress(progress);
          }
        });

        // Setup load handler
        xhr.addEventListener("load", () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
          } else {
            reject(new Error(`Upload failed with status ${xhr.status}`));
          }
        });

        // Setup error handler
        xhr.addEventListener("error", () => {
          reject(new Error("Network error occurred during upload"));
        });

        // Setup abort handler
        xhr.addEventListener("abort", () => {
          reject(new Error("Upload was aborted"));
        });

        // Open and send the request
        xhr.open(
          "PUT",
          `${env.VITE_BACKEND_BASE_URL}/uploads/${id}/part/${index}?${queryParams}`,
        );
        xhr.withCredentials = true;
        xhr.send(data);
      });
    },

    complete: async (id: string) => {
      await fetch(`${env.VITE_BACKEND_BASE_URL}/uploads/${id}/complete`, {
        method: "PATCH",
        credentials: "include",
      });
    },

    delete: async (id: string) => {
      await fetch(`${env.VITE_BACKEND_BASE_URL}/uploads/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
    },
  },

  movies: {
    getMany: async (
      options: z4.infer<typeof movieSchema.api.getMany.input.query>,
    ) => {
      const queryParams = makeQueryParams(options);

      const response = await fetch(
        `${env.VITE_BACKEND_BASE_URL}/movies?${queryParams}`,
        {
          credentials: "include",
        },
      );
      const json: unknown = await response.json();
      return movieSchema.api.getMany.output.parse(json);
    },

    get: async (id: string) => {
      const response = await fetch(
        `${env.VITE_BACKEND_BASE_URL}/movies/${id}`,
        {
          credentials: "include",
        },
      );
      const json: unknown = await response.json();
      return movieSchema.api.get.output.parse(json);
    },

    getDisplayableSections: async () => {
      const response = await fetch(
        `${env.VITE_BACKEND_BASE_URL}/movies/displayable-sections`,
        {
          credentials: "include",
        },
      );
      const json: unknown = await response.json();
      return movieSchema.api.getDisplayableSections.output.parse(json);
    },

    update: async (id: string, data: MovieUpdate) => {
      return await fetch(`${env.VITE_BACKEND_BASE_URL}/movies/${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      })
        .then((res) => res.json())
        .then((data) => movieSchema.api.update.output.parse(data));
    },

    delete: async (id: string) => {
      await fetch(`${env.VITE_BACKEND_BASE_URL}/movies/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
    },

    generatePlaylist: async (id: string, streamsIds: string[]) => {
      const queryParams = makeQueryParams({ streamsIds });
      const response = await fetch(
        `${env.VITE_BACKEND_BASE_URL}/movies/${id}/playlist?${queryParams}`,
        {
          credentials: "include",
        },
      );
      const json: unknown = await response.json();
      return movieSchema.api.generatePlaylist.output.parse(json);
    },
  },

  tmdb: {
    getGenres: async (language: string) => {
      const response = await fetch(
        `${env.VITE_BACKEND_BASE_URL}/tmdb/genres?${makeQueryParams({ language })}`,
        {
          credentials: "include",
        },
      );
      const json: unknown = await response.json();
      return tmdbSchema.api.getGenres.output.parse(json);
    },

    searchMovies: async (query: string, year?: number) => {
      const response = await fetch(
        `${env.VITE_BACKEND_BASE_URL}/tmdb/search?${makeQueryParams({ query, year })}`,
        {
          credentials: "include",
        },
      );
      const json: unknown = await response.json();
      return tmdbSchema.api.searchMovies.output.parse(json);
    },

    getMovieDetails: async (id: number, language: string) => {
      const response = await fetch(
        `${env.VITE_BACKEND_BASE_URL}/tmdb/movie/${id}?${makeQueryParams({ language })}`,
        {
          credentials: "include",
        },
      );
      const json: unknown = await response.json();
      return tmdbSchema.api.getMovieDetails.output.parse(json);
    },

    getMovieDetailsBulk: async (ids: number[], language: string) => {
      if (ids.length === 0) return {};

      const response = await fetch(
        `${env.VITE_BACKEND_BASE_URL}/tmdb/movie/bulk?${makeQueryParams({ ids, language })}`,
        {
          credentials: "include",
        },
      );
      const json: unknown = await response.json();
      return tmdbSchema.api.getMovieDetailsBulk.output.parse(json);
    },
  },
};

export { rawApi };

// API with React Query integration
export const api = {
  users: {
    list: createQueryBuilder(["users", "list"], rawApi.users.list),
    get: createQueryBuilder(["users", "get"], rawApi.users.get),
    update: createMutationBuilder(["users"], rawApi.users.update),
    delete: createMutationBuilder(["users"], rawApi.users.delete),
    deleteMe: createMutationBuilder(["users"], rawApi.users.deleteMe),
  },

  appSettings: {
    get: createQueryBuilder(["appSettings"], rawApi.appSettings.get),
    update: createMutationBuilder(["appSettings"], rawApi.appSettings.update),
  },

  uploads: {
    create: createMutationBuilder(["uploads", "create"], rawApi.uploads.create),
    get: createQueryBuilder(["uploads", "get"], rawApi.uploads.get),
    uploadPart: createMutationBuilder(
      ["uploads", "uploadPart"],
      rawApi.uploads.uploadPart,
    ),
    complete: createMutationBuilder(
      ["uploads", "complete"],
      rawApi.uploads.complete,
    ),
    delete: createMutationBuilder(["uploads", "delete"], rawApi.uploads.delete),
  },

  movies: {
    getMany: createQueryBuilder(["movies", "getMany"], rawApi.movies.getMany),
    get: createQueryBuilder(["movies", "get"], rawApi.movies.get),
    getDisplayableSections: createQueryBuilder(
      ["movies", "getDisplayableSections"],
      rawApi.movies.getDisplayableSections,
    ),
    update: createMutationBuilder(["movies", "update"], rawApi.movies.update),
    delete: createMutationBuilder(["movies", "delete"], rawApi.movies.delete),
    generatePlaylist: createMutationBuilder(
      ["movies", "generatePlaylist"],
      rawApi.movies.generatePlaylist,
    ),
  },

  tmdb: {
    getGenres: createQueryBuilder(["tmdb", "getGenres"], rawApi.tmdb.getGenres),
    searchMovies: createQueryBuilder(
      ["tmdb", "searchMovies"],
      rawApi.tmdb.searchMovies,
    ),
    getMovieDetails: createQueryBuilder(
      ["tmdb", "getMovieDetails"],
      rawApi.tmdb.getMovieDetails,
    ),
    getMovieDetailsBulk: createQueryBuilder(
      ["tmdb", "getMovieDetailsBulk"],
      rawApi.tmdb.getMovieDetailsBulk,
    ),
  },
};
