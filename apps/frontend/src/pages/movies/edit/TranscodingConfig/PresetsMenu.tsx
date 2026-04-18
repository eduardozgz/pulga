import { useState } from "react";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import TuneIcon from "@mui/icons-material/Tune";
import {
  Button,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
} from "@mui/material";
import { useTranslation } from "react-i18next";

import type { Preset } from "./presets";
import { usePortalContainer } from "./PortalContainerContext";
import { presets } from "./presets";

export function PresetsMenu({
  onApply,
}: {
  onApply: (preset: Preset) => void;
}) {
  const { t } = useTranslation();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const open = Boolean(anchorEl);
  const container = usePortalContainer();

  return (
    <>
      <Button
        size="small"
        variant="outlined"
        startIcon={<TuneIcon />}
        endIcon={<ArrowDropDownIcon />}
        onClick={(e) => setAnchorEl(e.currentTarget)}
      >
        {t("page.movies.edit.transcoding.presets.button")}
      </Button>
      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={() => setAnchorEl(null)}
        container={container}
      >
        {presets.map((preset) => (
          <MenuItem
            key={preset.id}
            onClick={() => {
              onApply(preset);
              setAnchorEl(null);
            }}
          >
            <ListItemIcon>
              <preset.Icon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{t(preset.nameKey)}</ListItemText>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
