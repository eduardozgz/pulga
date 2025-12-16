import { useRef } from "react";
import SearchIcon from "@mui/icons-material/Search";
import { InputBase } from "@mui/material";
import { useTranslation } from "react-i18next";

import { cn } from "~/lib/cn";

export default function SearchInput({
  className,
  value,
  onChange,
  onFocus,
}: {
  className?: string;
  value?: string;
  onChange?: (value: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { t } = useTranslation();
  return (
    <div
      className={cn(
        "flex w-full cursor-text items-center gap-2 rounded-full bg-white/20 px-2.5 py-1 transition-all duration-300 focus-within:bg-white/30 hover:bg-white/30 sm:flex",
        value ? "w-[400px]" : "sm:w-[300px] md:focus-within:w-[400px]",
        className,
      )}
      onClick={() => {
        inputRef.current?.focus();
        onFocus?.();
      }}
    >
      <SearchIcon />
      <InputBase
        inputRef={inputRef}
        className="w-full"
        placeholder={t("page.movies.search.searchLabel")}
        value={value ?? ""}
        onChange={(e) => onChange?.(e.target.value)}
        onFocus={onFocus}
      />
    </div>
  );
}
