import { route } from "react-router-typesafe-routes";
import { zod } from "react-router-typesafe-routes/zod";
import { z } from "zod/v4";

export const routes = route({
  path: "",
  children: {
    login: route({
      path: "login",
    }),
    notAuthorized: route({
      path: "not-authorized",
    }),
    movies: route({
      path: "movies",
      children: {
        details: route({
          path: ":id",
          params: { id: zod(z.string()) },
        }),
        edit: route({
          path: ":id/edit",
          params: { id: zod(z.string()) },
        }),
        watch: route({
          path: ":id/watch",
          params: { id: zod(z.string()) },
        }),
      },
    }),
    users: route({
      path: "users",
      children: {
        edit: route({
          path: ":id",
          params: { id: zod(z.string()) },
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
          params: { id: zod(z.string()) },
        }),
      },
    }),
  },
});
