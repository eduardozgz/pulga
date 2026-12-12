import qs from "qs";
import { z } from "zod/v4";

import type {
  AppSettings,
  AppSettingsUpdate,
} from "@app/common/schemas/appSettings";
import type { MovieUpdate } from "@app/common/schemas/movie";
import type { PaginatedResponse } from "@app/common/schemas/pagination";
import type { Room, RoomCreate, RoomUpdate } from "@app/common/schemas/room";
import type { TranscodingUpdate } from "@app/common/schemas/transcodings";
import type {
  GetManyUsersInput,
  User,
  UserUpdate,
} from "@app/common/schemas/user";
import { appSettingsSchema } from "@app/common/schemas/appSettings";
import { authSchema } from "@app/common/schemas/auth";
import { movieSchema } from "@app/common/schemas/movie";
import { roomSchema } from "@app/common/schemas/room";
import { tmdbSchema } from "@app/common/schemas/tmdb";
import { transcodingSchema } from "@app/common/schemas/transcodings";
import { uploadSchema } from "@app/common/schemas/upload";
import { userSchema } from "@app/common/schemas/user";

import { env } from "~/env";
import { routes } from "~/routes";
import { authClient } from "./auth";
import {
  createMutationBuilder,
  createQueryBuilder,
} from "./react-query-builder";

const makeQueryParams = (params: Record<string, unknown>) => {
  return qs.stringify(params, { allowEmptyArrays: true });
};

const request = async (
  method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH",
  url: string,
  query?: Record<string, unknown>,
  body?: unknown,
) => {
  const queryParams = query ? makeQueryParams(query) : "";
  const response = await fetch(
    `${env.BACKEND_BASE_URL}/${url}?${queryParams}`,
    {
      method,
      credentials: "include",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    },
  ).catch(() => {
    throw new Error("UNKNOWN_ERROR");
  });

  if (!response.headers.get("Content-Type")?.includes("application/json")) {
    // A failed answer that is not JSON comes from a proxy, not the backend
    if (!response.ok) throw new Error("UNKNOWN_ERROR");
    return;
  }

  const json: unknown = await response.json();

  if (!response.ok) {
    const extractedError = z.object({ error: z.string() }).safeParse(json);

    if (extractedError.success) {
      throw new Error(extractedError.data.error);
    }

    throw new Error("Unknown error");
  }

  return json;
};

const rawApi = {
  auth: {
    getAuthProviders: async () => {
      return await request("GET", "auth-providers").then((data) =>
        authSchema.api.getAuthProviders.output.parse(data),
      );
    },
  },

  users: {
    list: async (
      options: GetManyUsersInput,
    ): Promise<PaginatedResponse<User>> => {
      return await request("GET", "users", options).then((data) =>
        userSchema.api.list.output.parse(data),
      );
    },

    get: async (id: string): Promise<User> => {
      return await request("GET", `users/${id}`).then((data) =>
        userSchema.api.get.output.parse(data),
      );
    },

    update: async (id: string, data: UserUpdate) => {
      return await request("PUT", `users/${id}`, undefined, data).then((data) =>
        userSchema.api.update.output.parse(data),
      );
    },

    delete: async (id: string) => {
      await request("DELETE", `users/${id}`);
    },

    deleteMe: async () => {
      await request("DELETE", `users/me`);
      await authClient.signOut();
      // Relative to the <base> tag of index.html, which has the path
      window.location.href = routes.login.$path({ relative: true });
    },
  },

  appSettings: {
    get: async (): Promise<AppSettings> => {
      return await request("GET", "appsettings").then((data) =>
        appSettingsSchema.api.get.output.parse(data),
      );
    },

    update: async (data: AppSettingsUpdate) => {
      return await request("PUT", "appsettings", undefined, data).then((data) =>
        appSettingsSchema.api.update.output.parse(data),
      );
    },
  },

  uploads: {
    create: async (filename: string) => {
      return await request("POST", "uploads", { filename }).then((data) =>
        uploadSchema.api.create.output.parse(data),
      );
    },

    get: async (id: string) => {
      return await request("GET", `uploads/${id}`).then((data) =>
        uploadSchema.api.get.output.parse(data),
      );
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

          // Listen for abort signal while the request runs
          const onAbort = () => {
            xhr.abort();
          };
          abortSignal.addEventListener("abort", onAbort);
          xhr.addEventListener("loadend", () => {
            abortSignal.removeEventListener("abort", onAbort);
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
            const error = new Error(`Upload failed with status ${xhr.status}`);
            reject(Object.assign(error, { status: xhr.status }));
          }
        });

        // Setup error handler. Status 0 means that no answer came.
        xhr.addEventListener("error", () => {
          const error = new Error("Network error occurred during upload");
          reject(Object.assign(error, { status: 0 }));
        });

        // Setup abort handler
        xhr.addEventListener("abort", () => {
          reject(new Error("Upload was aborted"));
        });

        // Open and send the request
        xhr.open(
          "PUT",
          `${env.BACKEND_BASE_URL}/uploads/${id}/part/${index}?${queryParams}`,
        );
        xhr.withCredentials = true;
        xhr.send(data);
      });
    },

    complete: async (id: string) => {
      await request("PATCH", `uploads/${id}/complete`);
    },

    delete: async (id: string) => {
      await request("DELETE", `uploads/${id}`);
    },
  },

  movies: {
    getMany: async (
      options: z.infer<typeof movieSchema.api.getMany.input.query>,
    ) => {
      return await request("GET", "movies", options).then((data) =>
        movieSchema.api.getMany.output.parse(data),
      );
    },

    get: async (id: string) => {
      return await request("GET", `movies/${id}`).then((data) =>
        movieSchema.api.get.output.parse(data),
      );
    },

    getDisplayableSections: async () => {
      return await request("GET", "movies/displayable-sections").then((data) =>
        movieSchema.api.getDisplayableSections.output.parse(data),
      );
    },

    getAvailableYears: async () => {
      return await request("GET", "movies/available-years").then((data) =>
        movieSchema.api.getAvailableYears.output.parse(data),
      );
    },
    getAvailableGenres: async () => {
      return await request("GET", "movies/available-genres").then((data) =>
        movieSchema.api.getAvailableGenres.output.parse(data),
      );
    },

    update: async (id: string, data: MovieUpdate) => {
      return await request("PATCH", `movies/${id}`, undefined, data).then(
        (data) => movieSchema.api.update.output.parse(data),
      );
    },

    delete: async (id: string) => {
      await request("DELETE", `movies/${id}`);
    },

    generatePlaylist: async (id: string, streamsIds: string[]) => {
      return await request("GET", `movies/${id}/playlist`, undefined, {
        streamsIds,
      }).then((data) => movieSchema.api.generatePlaylist.output.parse(data));
    },

    generatePlaylistUrl: (id: string, streamsIds: string[]) =>
      `${env.BACKEND_BASE_URL}/movies/${id}/playlist?${makeQueryParams({ streamsIds })}`,
  },

  tmdb: {
    getGenres: async (language: string) => {
      return await request("GET", "tmdb/genres", { language }).then((data) =>
        tmdbSchema.api.getGenres.output.parse(data),
      );
    },

    searchMovies: async (query: string, year?: number) => {
      return await request("GET", "tmdb/search", { query, year }).then((data) =>
        tmdbSchema.api.searchMovies.output.parse(data),
      );
    },

    getMovieDetails: async (id: number, language: string) => {
      return await request("GET", `tmdb/movie/${id}`, { language }).then(
        (data) => tmdbSchema.api.getMovieDetails.output.parse(data),
      );
    },

    getMovieDetailsBulk: async (ids: number[], language: string) => {
      if (ids.length === 0) return {};

      return await request("GET", "tmdb/movie/bulk", { ids, language }).then(
        (data) => tmdbSchema.api.getMovieDetailsBulk.output.parse(data),
      );
    },
  },

  transcoding: {
    get: async (movieId: string) => {
      return await request("GET", `transcodings/${movieId}`).then((data) =>
        transcodingSchema.api.get.output.parse(data),
      );
    },

    update: async (movieId: string, data: TranscodingUpdate[]) => {
      await request("PUT", `transcodings/${movieId}`, undefined, data);
    },

    perform: async (movieId: string, transcodingIds: string[]) => {
      await request("POST", `transcodings/${movieId}/perform`, undefined, {
        transcodingIds,
      });
    },
    cancel: async (movieId: string, transcodingIds: string[]) => {
      await request("POST", `transcodings/${movieId}/cancel`, undefined, {
        transcodingIds,
      });
    },
    getProgress: async (movieId: string) => {
      return await request("GET", `transcodings/${movieId}/progress`).then(
        (data) => transcodingSchema.api.getProgress.output.parse(data),
      );
    },
    freeze: async (movieId: string) => {
      await request("POST", `transcodings/${movieId}/freeze`);
    },
    getFrozen: async (movieId: string) => {
      return await request("GET", `transcodings/${movieId}/frozen`).then(
        (data) => transcodingSchema.api.getFrozen.output.parse(data),
      );
    },
  },

  rooms: {
    getMany: async (
      options: z.infer<typeof roomSchema.api.getMany.input.query>,
    ) => {
      return await request("GET", "rooms", options).then((data) =>
        roomSchema.api.getMany.output.parse(data),
      );
    },

    create: async (data: RoomCreate): Promise<Room> => {
      return await request("POST", "rooms", undefined, data).then((data) =>
        roomSchema.api.create.output.parse(data),
      );
    },

    get: async (id: string): Promise<Room> => {
      return await request("GET", `rooms/${id}`).then((data) =>
        roomSchema.api.get.output.parse(data),
      );
    },

    update: async (id: string, data: RoomUpdate): Promise<Room> => {
      return await request("PUT", `rooms/${id}`, undefined, data).then((data) =>
        roomSchema.api.update.output.parse(data),
      );
    },

    delete: async (id: string) => {
      await request("DELETE", `rooms/${id}`);
    },

    getUsers: async (id: string) => {
      return await request("GET", `rooms/${id}/users`).then((data) =>
        roomSchema.api.getUsers.output.parse(data),
      );
    },

    getState: async (id: string) => {
      return await request("GET", `rooms/${id}/state`).then((data) =>
        roomSchema.api.getState.output.parse(data),
      );
    },
  },
};

export { rawApi };

// API with React Query integration
export const api = {
  auth: {
    getAuthProviders: createQueryBuilder(
      ["auth", "getAuthProviders"],
      rawApi.auth.getAuthProviders,
    ),
  },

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
    getAvailableYears: createQueryBuilder(
      ["movies", "getAvailableYears"],
      rawApi.movies.getAvailableYears,
    ),
    getAvailableGenres: createQueryBuilder(
      ["movies", "getAvailableGenres"],
      rawApi.movies.getAvailableGenres,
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

  transcoding: {
    get: createQueryBuilder(["transcoding", "get"], rawApi.transcoding.get),
    update: createMutationBuilder(
      ["transcoding", "update"],
      rawApi.transcoding.update,
    ),
    perform: createMutationBuilder(
      ["transcoding", "perform"],
      rawApi.transcoding.perform,
    ),
    cancel: createMutationBuilder(
      ["transcoding", "cancel"],
      rawApi.transcoding.cancel,
    ),
    getProgress: createQueryBuilder(
      ["transcoding", "getProgress"],
      rawApi.transcoding.getProgress,
    ),
    freeze: createMutationBuilder(
      ["transcoding", "freeze"],
      rawApi.transcoding.freeze,
    ),
    getFrozen: createQueryBuilder(
      ["transcoding", "getFrozen"],
      rawApi.transcoding.getFrozen,
    ),
  },

  rooms: {
    getMany: createQueryBuilder(["rooms", "getMany"], rawApi.rooms.getMany),
    get: createQueryBuilder(["rooms", "get"], rawApi.rooms.get),
    create: createMutationBuilder(["rooms", "create"], rawApi.rooms.create),
    update: createMutationBuilder(["rooms", "update"], rawApi.rooms.update),
    delete: createMutationBuilder(["rooms", "delete"], rawApi.rooms.delete),
    getUsers: createQueryBuilder(["rooms", "getUsers"], rawApi.rooms.getUsers),
    getState: createQueryBuilder(["rooms", "getState"], rawApi.rooms.getState),
  },
};
