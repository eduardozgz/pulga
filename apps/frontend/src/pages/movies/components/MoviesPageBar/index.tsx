import { useMemo, useRef, useState } from "react";
import CloseIcon from "@mui/icons-material/Close";
import MenuIcon from "@mui/icons-material/Menu";
import MenuOpenIcon from "@mui/icons-material/MenuOpen";
import SearchIcon from "@mui/icons-material/Search";
import UploadIcon from "@mui/icons-material/Upload";
import { AppBar, IconButton, Tooltip, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { hasPermission, Permission } from "@app/common/permissions";

import type { UploadDialogRef } from "../../upload/UploadDialog";
import { useDrawerState } from "~/layout/drawer-state";
import { api } from "~/lib/api";
import { cn } from "~/lib/cn";
import { useAssertedSession } from "~/lib/useAssertedSession";
import UploadDialog from "../../upload/UploadDialog";
import FilterableSection from "./FilterableSection";
import FilterableSectionRow from "./FilterableSectionRow";
import FilterableSectionRowItem from "./FilterableSectionRowItem";
import SearchInput from "./SearchInput";

interface MoviesPageBarProps {
  filter: {
    year?: number | undefined;
    genre?: number[] | undefined;
    search?: string;
  };
  onFilterChange: (filter: {
    year?: number | undefined;
    genre?: number[] | undefined;
    search?: string;
  }) => void;
}

export default function MoviesPageBar({
  filter,
  onFilterChange,
}: MoviesPageBarProps) {
  const { isOpen, setIsOpen } = useDrawerState();
  const { t, i18n } = useTranslation();
  const session = useAssertedSession();
  const [searchOpen, setSearchOpen] = useState(false);

  const uploadDialogRef = useRef<UploadDialogRef>(null);

  const { data: availableYears } = useQuery(
    api.movies.getAvailableYears.queryOptions(),
  );
  const { data: availableGenres } = useQuery(
    api.movies.getAvailableGenres.queryOptions(),
  );

  const { data: genres } = useQuery(
    api.tmdb.getGenres.queryOptions(i18n.language),
  );

  const genresToDisplay = useMemo(() => {
    const genresMap = new Map(genres?.map((genre) => [genre.id, genre]));
    return (
      availableGenres
        ?.map((genreId) => genresMap.get(genreId))
        .filter(Boolean)
        .sort((a, b) => a.name.localeCompare(b.name)) ?? []
    );
  }, [genres, availableGenres]);

  const genresToDisplayRow1 = useMemo(() => {
    return genresToDisplay.filter((_genre, index) => index % 2 === 0);
  }, [genresToDisplay]);
  const genresToDisplayRow2 = useMemo(() => {
    return genresToDisplay.filter((_genre, index) => index % 2 === 1);
  }, [genresToDisplay]);

  const filterByYear = (year: number) => {
    if (year === filter.year) {
      onFilterChange({ ...filter, year: undefined });
    } else {
      onFilterChange({ ...filter, year });
    }
  };

  const filterByGenre = (genre: number) => {
    if (filter.genre?.includes(genre)) {
      onFilterChange({
        ...filter,
        genre: filter.genre.filter((g) => g !== genre),
      });
    } else {
      onFilterChange({ ...filter, genre: [...(filter.genre ?? []), genre] });
    }
  };

  return (
    <>
      <AppBar
        position="sticky"
        color="transparent"
        elevation={0}
        classes={{
          positionSticky: cn(
            "backdrop-blur-3xl",
            "supports-backdrop-filter:bg-background/60 bg-background-default/50",
          ),
        }}
      >
        <div
          className={cn(
            "relative flex h-[88px] flex-col overflow-hidden transition-all duration-300",
            searchOpen && "h-[calc(88px+136px+92px+24px)]",
          )}
        >
          <div className="flex items-center justify-between gap-2 p-6">
            <IconButton
              color="inherit"
              aria-label={
                isOpen ? t("pageBar.closeDrawer") : t("pageBar.openDrawer")
              }
              className="-ml-2"
              onClick={() => setIsOpen(!isOpen)}
            >
              {isOpen ? <MenuOpenIcon /> : <MenuIcon />}
            </IconButton>
            <Typography
              variant="h6"
              noWrap
              component="div"
              className={cn("mr-auto", searchOpen && "hidden sm:block")}
            >
              {t("page.movies.title")}
            </Typography>
            <SearchInput
              value={filter.search}
              onChange={(value) => onFilterChange({ ...filter, search: value })}
              onFocus={() => {
                setSearchOpen(true);
              }}
              className={cn("hidden", searchOpen && "flex")}
            />
            <div className="ml-auto flex items-center gap-2">
              {hasPermission(session.user.permissions, Permission.UPLOADER) &&
                !searchOpen && (
                  <Tooltip title={t("page.movies.uploadButtonLabel")}>
                    <IconButton onClick={() => uploadDialogRef.current?.open()}>
                      <UploadIcon />
                    </IconButton>
                  </Tooltip>
                )}
              {searchOpen ? (
                <IconButton onClick={() => setSearchOpen(false)}>
                  <CloseIcon />
                </IconButton>
              ) : (
                <Tooltip
                  title={t("page.movies.search.searchLabel")}
                  className="sm:hidden"
                >
                  <IconButton onClick={() => setSearchOpen(true)}>
                    <SearchIcon />
                  </IconButton>
                </Tooltip>
              )}
            </div>
          </div>
          <div>
            <FilterableSection title={t("page.movies.search.genresLabel")}>
              <FilterableSectionRow>
                {genresToDisplayRow1.map((genre) => (
                  <FilterableSectionRowItem
                    key={genre.id}
                    active={filter.genre?.includes(genre.id)}
                    onClick={() => filterByGenre(genre.id)}
                  >
                    <Typography variant="body1">{genre.name}</Typography>
                  </FilterableSectionRowItem>
                ))}
              </FilterableSectionRow>
              <FilterableSectionRow>
                {genresToDisplayRow2.map((genre) => (
                  <FilterableSectionRowItem
                    key={genre.id}
                    active={filter.genre?.includes(genre.id)}
                    onClick={() => filterByGenre(genre.id)}
                  >
                    <Typography variant="body1">{genre.name}</Typography>
                  </FilterableSectionRowItem>
                ))}
              </FilterableSectionRow>
            </FilterableSection>
            <FilterableSection title={t("page.movies.search.yearsLabel")}>
              <FilterableSectionRow>
                {availableYears?.map((year) => (
                  <FilterableSectionRowItem
                    key={year}
                    active={year === filter.year}
                    onClick={() => filterByYear(year)}
                  >
                    <Typography variant="body1">{year}</Typography>
                  </FilterableSectionRowItem>
                ))}
              </FilterableSectionRow>
            </FilterableSection>
          </div>
        </div>
      </AppBar>

      <UploadDialog ref={uploadDialogRef} />
    </>
  );
}
