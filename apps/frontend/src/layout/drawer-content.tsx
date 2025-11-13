import "@mui/icons-material";

import type { TFunction } from "i18next";
import LocalMoviesIcon from "@mui/icons-material/LocalMovies";
import LogoutIcon from "@mui/icons-material/Logout";
import PeopleIcon from "@mui/icons-material/People";
import PlayCircleOutlineIcon from "@mui/icons-material/PlayCircleOutline";
import {
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
} from "@mui/material";
import { useTranslation } from "react-i18next";

import { hasPermission, Permission } from "@app/common/permissions";

import LanguageSelector from "~/components/LanguageSelector";
import { authClient } from "~/lib/auth";
import { NavLinkBehavior } from "~/lib/mui-rr";
import { routes } from "~/routes";
import Logo from "../components/Logo";
import { useDrawerState } from "./drawer-state";

interface Item {
  label: string;
  icon: React.ReactNode;
  href: string;
  requiredPermissions?: Permission[];
}

const items = (t: TFunction) =>
  [
    {
      label: t("main-layout.drawer.rooms"),
      icon: <PlayCircleOutlineIcon />,
      href: routes.rooms.$path(),
      requiredPermissions: ["BASIC"],
    },
    {
      label: t("main-layout.drawer.movies"),
      icon: <LocalMoviesIcon />,
      href: routes.movies.$path(),
      requiredPermissions: ["BASIC"],
    },
    {
      label: t("main-layout.drawer.users"),
      icon: <PeopleIcon />,
      href: routes.users.$path(),
      requiredPermissions: ["ADMIN"],
    },
  ] satisfies Item[];

function DrawerItem({ item }: { item: Item }) {
  const { setIsOpen } = useDrawerState();
  const { data: session } = authClient.useSession();

  if (!session) {
    return null;
  }

  if (
    item.requiredPermissions &&
    !item.requiredPermissions.every((permission) =>
      hasPermission(session.user.permissions, Permission[permission]),
    )
  ) {
    return null;
  }

  return (
    <ListItemButton
      key={item.label}
      href={item.href}
      component={NavLinkBehavior}
      className={
        "my-2 rounded-md hover:bg-primary/10 focus:bg-primary/10 focus-visible:bg-primary/10 [&.active]:bg-primary/20"
      }
      onClick={() => setIsOpen(false)}
    >
      <ListItemIcon className="text-inherit">{item.icon}</ListItemIcon>
      <ListItemText primary={item.label} />
    </ListItemButton>
  );
}

export default function DrawerContent() {
  const { t } = useTranslation();
  return (
    <div className="flex h-full flex-col overflow-auto">
      <div className="mt-3 flex items-center justify-between">
        <Logo className="m-2" />
        <LanguageSelector />
      </div>
      <List component="nav" className="grow-0 pb-0">
        {items(t).map((item, index) => (
          <DrawerItem key={item.label + index} item={item} />
        ))}
      </List>
      <div className="grow"></div>
      <List component="nav" className="grow-0 py-0">
        <ListItemButton
          onClick={() => authClient.signOut()}
          className={
            "mt-auto rounded-md hover:bg-secondary/10 focus:bg-secondary/10 focus-visible:bg-secondary/10 [&.active]:bg-secondary/20"
          }
        >
          <ListItemIcon className="text-inherit">
            <LogoutIcon />
          </ListItemIcon>
          <ListItemText primary={t("main-layout.drawer.logout")} />
        </ListItemButton>
      </List>
    </div>
  );
}
