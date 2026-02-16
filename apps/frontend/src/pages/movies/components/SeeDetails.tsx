import {
  Add as AddIcon,
  Close as CloseIcon,
  Tune as TuneIcon,
} from "@mui/icons-material";
import PlayCircleOutlineIcon from "@mui/icons-material/PlayCircleOutline";
import {
  Button,
  Dialog,
  IconButton,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useTypedParams } from "react-router-typesafe-routes";

import { hasPermission, Permission } from "@app/common/permissions";

import { api } from "~/lib/api";
import { cn } from "~/lib/cn";
import { LinkBehavior } from "~/lib/mui-rr";
import { useNavigate } from "~/lib/navigation";
import { useAssertedSession } from "~/lib/useAssertedSession";
import { routes } from "~/routes";
import { GeneratePlayLinkButton } from "./GeneratePlayLinkButton";
import Poster from "./Poster";

export default function SeeDetails() {
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const { id } = useTypedParams(routes.movies.details);
  const session = useAssertedSession();

  const { data: tmdbGenres } = useQuery({
    ...api.tmdb.getGenres.queryOptions(i18n.language),
  });

  const movieQuery = useQuery({
    ...api.movies.get.queryOptions(id),
  });
  const tmdbMovieQuery = useQuery({
    ...api.tmdb.getMovieDetails.queryOptions(
      movieQuery.data?.tmdbId ?? 0,
      i18n.language,
    ),
    enabled: !!movieQuery.data?.tmdbId,
  });

  const open = Boolean(id && movieQuery.isSuccess && !tmdbMovieQuery.isLoading);

  const handleClose = () => {
    void navigate(-1);
  };

  const tags = [
    movieQuery.data?.year ? movieQuery.data.year.toString() : null,
    ...(
      tmdbGenres?.filter((genre) =>
        movieQuery.data?.tmdbGenresIds.includes(genre.id),
      ) ?? []
    ).map((genre) => genre.name),
  ]
    .filter((tag) => tag !== null)
    .join(" • ");

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="md"
      fullWidth
      fullScreen={isMobile}
      slotProps={{
        paper: {
          elevation: 1,
        },
      }}
    >
      <div className="relative h-full min-h-[600px]">
        <div
          className="absolute h-[350px] w-full bg-cover bg-center"
          style={{
            backgroundImage: `url(${tmdbMovieQuery.data?.backdropUrl})`,
          }}
        >
          <div className="absolute bottom-0 h-[190px] w-full bg-linear-to-t/shorter from-[#1e1e1e] to-transparent"></div>
        </div>
      </div>
      <div className="absolute flex h-full w-full flex-col">
        <div className="flex justify-between p-4 [&>*>*]:drop-shadow-[0_0_8px_rgba(0,0,0,1)]">
          <Tooltip title={t("page.movies.details.close")}>
            <IconButton onClick={handleClose}>
              <CloseIcon />
            </IconButton>
          </Tooltip>
          <div className="flex gap-1">
            {id && <GeneratePlayLinkButton movieId={id} />}
            {hasPermission(session.user.permissions, Permission.PROCESSOR) && (
              <LinkBehavior
                href={routes.movies.edit.$buildPath({
                  params: { id },
                })}
              >
                <Tooltip title={t("page.movies.details.editMovie")}>
                  <IconButton>
                    <TuneIcon />
                  </IconButton>
                </Tooltip>
              </LinkBehavior>
            )}
          </div>
        </div>
        <div
          className={cn(
            "flex w-full grow flex-col items-center gap-4 px-4 sm:flex-row md:px-10",
            tmdbMovieQuery.data ? "mt-[300px] sm:mt-[100px]" : "",
          )}
        >
          <Poster
            movie={movieQuery.data}
            tmdbMovie={tmdbMovieQuery.data}
            className="hidden shadow-lg sm:block"
          />
          <div
            className={cn(
              "mb-3 flex grow flex-col gap-3",
              isMobile && !tmdbMovieQuery.data ? "w-full text-center" : "",
            )}
          >
            <Typography
              variant="h4"
              component="h1"
              className="font-bold text-shadow-md"
            >
              {tmdbMovieQuery.data?.title ?? movieQuery.data?.altTitle}
            </Typography>
            <Typography
              variant="subtitle2"
              className="font-bold text-shadow-md"
            >
              {tags}
            </Typography>
            <Typography variant="body2" className="text-shadow-md">
              {tmdbMovieQuery.data?.overview}
            </Typography>
            <div className="mt-auto flex flex-col gap-3 sm:flex-row">
              <Button
                variant="contained"
                color="secondary"
                startIcon={<PlayCircleOutlineIcon />}
                href={routes.movies.watch.$buildPath({
                  params: { id },
                })}
              >
                {t("page.movies.details.watchNow")}
              </Button>
              <Button
                variant="contained"
                color="primary"
                startIcon={<AddIcon />}
                href={routes.rooms.create.$buildPath({
                  searchParams: { movieId: id },
                })}
              >
                {t("page.movies.details.createRoom")}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
