import {
  Menu as MenuIcon,
  MenuOpen as MenuOpenIcon,
} from "@mui/icons-material";
import { Box, IconButton, Toolbar, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";

import { useDrawerState } from "~/layout/drawer-state";

export default function PlayerPageBar({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  const { isOpen, setIsOpen } = useDrawerState();
  const { t } = useTranslation();

  return (
    <Box
      sx={{
        background:
          "linear-gradient(to bottom, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.2) 50%, transparent 100%)",
        display: "flex",
        alignItems: "center",
        gap: 1,
      }}
    >
      <Toolbar className="w-full py-6">
        <IconButton
          edge="start"
          color="inherit"
          aria-label={
            isOpen ? t("pageBar.closeDrawer") : t("pageBar.openDrawer")
          }
          className="mr-2"
          onClick={() => setIsOpen(!isOpen)}
          sx={{
            color: "white",
          }}
        >
          {isOpen ? <MenuOpenIcon /> : <MenuIcon />}
        </IconButton>
        <Typography variant="h6" noWrap component="div">
          {title}
        </Typography>
        {children}
      </Toolbar>
    </Box>
  );
}
