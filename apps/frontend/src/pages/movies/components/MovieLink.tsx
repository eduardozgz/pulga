import type { Movie } from "@app/common/schemas/movie";
import type { TmdbMovieDetails } from "@app/common/schemas/tmdb";

import { useDragContext } from "~/lib/drag-context";
import { LinkBehavior } from "~/lib/mui-rr";
import { routes } from "~/routes";
import Poster from "./Poster";

export default function MovieLink({
  movie,
  edit,
  onHover,
  onFocus,
}: {
  movie: Movie & { tmdb?: TmdbMovieDetails };
  edit?: boolean;
  onHover?: () => void;
  onFocus?: () => void;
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
      onMouseEnter={onHover}
      onFocus={onFocus}
    >
      <Poster movie={movie} tmdbMovie={movie.tmdb} />
    </LinkBehavior>
  );
}
