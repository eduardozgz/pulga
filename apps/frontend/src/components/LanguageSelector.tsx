import * as React from "react";
import TranslateIcon from "@mui/icons-material/Translate";
import { IconButton, Tooltip } from "@mui/material";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { useTranslation } from "react-i18next";

import { languageEntries, languages } from "~/lib/i18n";

export default function LanguageSelector({
  className,
}: {
  className?: string;
}) {
  const { i18n, t } = useTranslation();
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);
  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    setAnchorEl(event.currentTarget);
  };
  const selectLanguage = (language: (typeof languages)[number]) => {
    void i18n.changeLanguage(language);
    handleClose();
  };
  const handleClose = () => {
    setAnchorEl(null);
  };

  return (
    <div className={className}>
      <Tooltip title={t("languageSelector.label")}>
        <IconButton
          id="language-selector-button"
          aria-controls={open ? "language-selector-menu" : undefined}
          aria-haspopup="true"
          aria-expanded={open ? "true" : undefined}
          onClick={handleClick}
          color="inherit"
        >
          <TranslateIcon />
        </IconButton>
      </Tooltip>
      <Menu
        id="language-selector-menu"
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
        slotProps={{
          list: {
            "aria-labelledby": "language-selector-button",
          },
        }}
      >
        {languages.map((language) => (
          <MenuItem
            key={language}
            onClick={() => selectLanguage(language)}
            sx={{
              color: language === i18n.language ? "primary.main" : "inherit",
            }}
          >
            {languageEntries[language]}
          </MenuItem>
        ))}
      </Menu>
    </div>
  );
}
