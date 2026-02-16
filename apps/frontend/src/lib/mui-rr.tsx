import type {
  LinkProps as RouterLinkProps,
  NavLinkProps as RouterNavLinkProps,
} from "react-router";
import React from "react";

import { Link as RouterLink, NavLink as RouterNavLink } from "~/lib/navigation";

export const LinkBehavior = React.forwardRef<
  HTMLAnchorElement,
  Omit<RouterLinkProps, "to"> & { href: RouterLinkProps["to"] }
>((props, ref) => {
  const { href, ...other } = props;
  // Map href (Material UI) -> to (react-router)
  return <RouterLink ref={ref} to={href} {...other} />;
});

export const NavLinkBehavior = React.forwardRef<
  HTMLAnchorElement,
  Omit<RouterNavLinkProps, "to" | "className"> & {
    href: RouterNavLinkProps["to"];
    className?: RouterNavLinkProps["className"];
  }
>((props, ref) => {
  const { href, ...other } = props;
  // Map href (Material UI) -> to (react-router)
  return <RouterNavLink ref={ref} to={href} {...other} />;
});
