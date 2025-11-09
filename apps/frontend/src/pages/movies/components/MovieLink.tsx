import { forwardRef } from "react";

import type { Movie } from "@app/common/schemas/movie";
import type { TmdbMovieDetails } from "@app/common/schemas/tmdb";

import { useDragContext } from "~/lib/drag-context";
import { LinkBehavior } from "~/lib/mui-rr";
import { routes } from "~/routes";
import Poster from "./Poster";

const MovieLink = forwardRef<
  HTMLAnchorElement,
  {
    movie: Movie & { tmdb?: TmdbMovieDetails };
    edit?: boolean;
    onFocus?: () => void;
    onMouseEnter?: () => void;
  }
>(({ movie, edit, onFocus, onMouseEnter }, forwardedRef) => {
  const { wasDragged } = useDragContext();

  return (
    <LinkBehavior
      ref={forwardedRef}
      draggable={false}
      href={
        edit
          ? routes.movies.edit.$buildPath({ params: { id: movie.id } })
          : routes.movies.details.$buildPath({ params: { id: movie.id } })
      }
      onClick={(e) => {
        if (wasDragged()) {
          e.preventDefault();
        }
      }}
      onMouseEnter={onMouseEnter}
      onFocus={onFocus}
    >
      <Poster movie={movie} tmdbMovie={movie.tmdb} />
    </LinkBehavior>
  );
});

export default MovieLink;
