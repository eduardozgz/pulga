import { route } from "react-router-typesafe-routes";
import { zod } from "react-router-typesafe-routes/zod";
import { z } from "zod/v4";

export const routes = route({
  path: "",
  children: {
    login: route({
      path: "login",
      searchParams: {
        redirectTo: zod(z.string().optional()),
      },
    }),
    notAuthorized: route({
      path: "not-authorized",
    }),
    movies: route({
      path: "movies",
      searchParams: {
        year: zod(z.coerce.number().optional()),
        genre: zod(z.array(z.coerce.number()).optional()),
        search: zod(z.string().optional()),
      },
      children: {
        details: route({
          path: ":id",
          params: { id: zod(z.string()).defined() },
        }),
        edit: route({
          path: ":id/edit",
          params: { id: zod(z.string()).defined() },
        }),
        watch: route({
          path: ":id/watch",
          params: { id: zod(z.string()).defined() },
        }),
      },
    }),
    users: route({
      path: "users",
      children: {
        edit: route({
          path: ":id",
          params: { id: zod(z.string()).defined() },
        }),
      },
    }),
    rooms: route({
      path: "rooms",
      children: {
        create: route({
          path: "create",
          searchParams: {
            movieId: zod(z.string().optional()),
          },
        }),
        details: route({
          path: ":id",
          params: { id: zod(z.string()).defined() },
        }),
      },
    }),
  },
});
