import type { z } from "zod/v4";
import { useMutation, useQuery } from "@tanstack/react-query";

import type { User, userUpdateSchema } from "@app/common/schemas";
import { userSchema } from "@app/common/schemas";

import { env } from "~/env";
import { authClient } from "./auth";
import { queryClient } from "./react-query";

export const api = {
  users: {
    list: async () => {
      return await fetch(`${env.VITE_BACKEND_BASE_URL}/users`)
        .then((res) => res.json())
        .then((data) => userSchema.array().parse(data));
    },
    update: async (id: string, data: z.infer<typeof userUpdateSchema>) => {
      return await fetch(`${env.VITE_BACKEND_BASE_URL}/users/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      })
        .then((res) => res.json())
        .then((data) => userSchema.parse(data));
    },

    delete: async (id: string) => {
      return await fetch(`${env.VITE_BACKEND_BASE_URL}/users/${id}`, {
        method: "DELETE",
      });
    },

    deleteMe: async () => {
      return await fetch(`${env.VITE_BACKEND_BASE_URL}/users/me`, {
        method: "DELETE",
      });
    },
  },
};

export const useUserList = () => {
  return useQuery({
    queryKey: ["users"],
    queryFn: () => api.users.list(),
  });
};

export const useUserUpdate = (id: string) => {
  return useMutation({
    mutationFn: (data: z.infer<typeof userUpdateSchema>) =>
      api.users.update(id, data),
    onMutate: (data) => {
      queryClient.setQueryData<User[]>(["users"], (old: User[] | undefined) => {
        if (!old) return [];

        return old.map((user) =>
          user.id === id ? { ...user, ...data } : user,
        );
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["users"] });
    },
  });
};

export const useUserDelete = (id: string) => {
  return useMutation({
    mutationFn: () => api.users.delete(id),
    onMutate: () => {
      queryClient.setQueryData<User[]>(["users"], (old: User[] | undefined) => {
        if (!old) return [];

        return old.filter((user) => user.id !== id);
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["users"] });
    },
  });
};

export const useUserDeleteMe = () => {
  return useMutation({
    mutationFn: () => api.users.deleteMe(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["users"] });
      void authClient.signOut();
    },
  });
};
