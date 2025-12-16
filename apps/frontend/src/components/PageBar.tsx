import MenuIcon from "@mui/icons-material/Menu";
import MenuOpenIcon from "@mui/icons-material/MenuOpen";
import { AppBar, IconButton, Toolbar, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";

import { useDrawerState } from "~/layout/drawer-state";
import { cn } from "~/lib/cn";

export default function PageBar({
  title,
  children,
  className,
}: {
  title: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const { isOpen, setIsOpen } = useDrawerState();
  const { t } = useTranslation();
  return (
    <AppBar
      position="sticky"
      color="transparent"
      elevation={0}
      classes={{
        positionSticky: cn(
          "supports-backdrop-filter:bg-background/60 bg-background-default/50 backdrop-blur",
          className,
        ),
      }}
    >
      <Toolbar className="py-6">
        <IconButton
          color="inherit"
          aria-label={
            isOpen ? t("pageBar.closeDrawer") : t("pageBar.openDrawer")
          }
          className="mr-2 sm:-ml-2"
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? <MenuOpenIcon /> : <MenuIcon />}
        </IconButton>
        <Typography variant="h6" noWrap component="div">
          {title}
        </Typography>
        {children}
      </Toolbar>
    </AppBar>
  );
}
