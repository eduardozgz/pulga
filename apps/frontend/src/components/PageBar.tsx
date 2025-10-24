import MenuIcon from "@mui/icons-material/Menu";
import MenuOpenIcon from "@mui/icons-material/MenuOpen";
import { AppBar, IconButton, Toolbar, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";

import { useDrawerState } from "~/layout/drawer-state";

export default function PageBar({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  const { isOpen, setIsOpen } = useDrawerState();
  const { t } = useTranslation();
  return (
    <AppBar
      position="sticky"
      color="transparent"
      elevation={0}
      classes={{
        positionSticky:
          "bg-background-default/95 backdrop-blur supports-[backdrop-filter]:bg-background/60",
      }}
    >
      <Toolbar className="py-6">
        <IconButton
          size="large"
          edge="start"
          color="inherit"
          aria-label={
            isOpen ? t("pageBar.closeDrawer") : t("pageBar.openDrawer")
          }
          className="mr-2"
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? <MenuOpenIcon /> : <MenuIcon />}
        </IconButton>
        <Typography
          variant="h6"
          noWrap
          component="div"
          sx={{ flexGrow: 1, display: { xs: "none", sm: "block" } }}
        >
          {title}
        </Typography>
        {children}
      </Toolbar>
    </AppBar>
  );
}
