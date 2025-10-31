import type { Movie } from "@app/common/schemas/movie";

import { useDragContext } from "~/lib/drag-context";
import { LinkBehavior } from "~/lib/mui-rr";
import { routes } from "~/routes";
import Poster from "./Poster";

export default function MovieLink({
  movie,
  edit,
}: {
  movie: Movie;
  edit?: boolean;
}) {
  const { wasDragged } = useDragContext();

  return (
    <LinkBehavior
      draggable={false}
      href={
        edit
          ? routes.movies.edit.$buildPath({ params: { id: movie.id } })
          : routes.movies.index.$buildPath({ params: { id: movie.id } })
      }
      onClick={(e) => {
        if (wasDragged()) {
          e.preventDefault();
        }
      }}
    >
      <Poster movie={movie} />
    </LinkBehavior>
  );
}
