import { route } from "react-router-typesafe-routes";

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
    }),
    users: route({
      path: "users",
    }),
    rooms: route({
      path: "rooms",
    }),
  },
});
