import type {
  AppSettings,
  AppSettingsUpdate,
} from "@app/common/schemas/appSettings.schema";
import type { PaginatedResponse } from "@app/common/schemas/pagination.schema";
import type { User, UserUpdate } from "@app/common/schemas/user.schema";
import { appSettingsSchema } from "@app/common/schemas/appSettings.schema";
import { uploadSchema } from "@app/common/schemas/upload.schema";
import { userSchema } from "@app/common/schemas/user.schema";

import { env } from "~/env";
import { routes } from "~/routes";
import { createMutationBuilder, createQueryBuilder } from "./api-builder";
import { authClient } from "./auth";

const makeQueryParams = (
  params: Record<string, string | number | undefined>,
) => {
  const stringParams: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      stringParams[key] = value.toString();
    }
  }
  return new URLSearchParams(stringParams).toString();
};

const rawApi = {
  users: {
    list: async (
      page = 0,
      limit = 10,
      search?: string,
    ): Promise<PaginatedResponse<User>> => {
      const queryParams = makeQueryParams(
        userSchema.api.list.input.query.parse({
          page,
          limit,
          search,
        }),
      );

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
};
