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
        index: route({
          path: ":id",
          params: { id: zod(z.string()) },
        }),
        edit: route({
          path: "edit/:id",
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
    }),
  },
});
