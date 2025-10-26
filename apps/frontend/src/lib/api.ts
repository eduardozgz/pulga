import type { z } from "zod/v4";

import type {
  AppSettings,
  appSettingsUpdateSchema,
  PaginatedResponse,
  User,
  userUpdateSchema,
} from "@app/common/schemas";
import {
  appSettingsSchema,
  paginatedResponseSchema,
  paginationQuerySchema,
  userSchema,
} from "@app/common/schemas";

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
      const queryParams = paginationQuerySchema.parse({ page, limit, search });
      const params = makeQueryParams(
        queryParams as Record<string, string | number | undefined>,
      );

      const response = await fetch(
        `${env.VITE_BACKEND_BASE_URL}/users?${params}`,
        {
          credentials: "include",
        },
      );
      const json: unknown = await response.json();
      return paginatedResponseSchema(userSchema).parse(json);
    },

    get: async (id: string): Promise<User> => {
      const response = await fetch(`${env.VITE_BACKEND_BASE_URL}/users/${id}`, {
        credentials: "include",
      });
      const json: unknown = await response.json();
      return userSchema.parse(json);
    },

    update: async (id: string, data: z.infer<typeof userUpdateSchema>) => {
      return await fetch(`${env.VITE_BACKEND_BASE_URL}/users/${id}`, {
        method: "PUT",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      })
        .then((res) => res.json())
        .then((data) => userSchema.parse(data));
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
      return appSettingsSchema.parse(json);
    },

    update: async (data: z.infer<typeof appSettingsUpdateSchema>) => {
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
