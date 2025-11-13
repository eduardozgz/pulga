import {
  Menu as MenuIcon,
  MenuOpen as MenuOpenIcon,
} from "@mui/icons-material";
import { Box, IconButton, Typography } from "@mui/material";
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
        padding: 2,
        paddingBottom: 6,
        display: "flex",
        alignItems: "center",
        gap: 1,
      }}
    >
      <IconButton
        color="inherit"
        aria-label={isOpen ? t("pageBar.closeDrawer") : t("pageBar.openDrawer")}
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
    </Box>
  );
}
