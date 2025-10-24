import { Navigate } from "react-router";

import { routes } from "~/routes";

export default function Home() {
  return <Navigate to={routes.movies.$path()} />;
}
