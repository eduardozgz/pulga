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
  },
});
