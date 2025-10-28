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
        .then((data) => appSettingsSchema.parse(data));
    },
  },
};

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
