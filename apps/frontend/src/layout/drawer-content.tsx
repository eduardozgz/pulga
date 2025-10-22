// import type { TFunction } from "i18next";

import "@mui/icons-material";

import {
  List,
  // ListItemButton,
  // ListItemIcon,
  // ListItemText,
} from "@mui/material";

// import { NavLinkBehavior } from "~/lib/mui-rr";

// interface Item {
//   label: string;
//   icon: React.ReactNode;
//   href: string;
// }

// const items = (t: TFunction) => [] satisfies Item[];

// function DrawerItem({
//   item,
//   onNavigate,
// }: {
//   item: Item;
//   onNavigate: () => void;
// }) {
//   return (
//     <ListItemButton
//       key={item.label}
//       href={item.href}
//       onClick={onNavigate}
//       component={NavLinkBehavior}
//       className={"[&.active]:text-primary"}
//     >
//       <ListItemIcon className="text-inherit">{item.icon}</ListItemIcon>
//       <ListItemText primary={item.label} />
//     </ListItemButton>
//   );
// }

export default function DrawerContent(_: { onNavigate: () => void }) {
  return (
    <div className="flex h-full flex-col overflow-auto">
      <List component="nav" className="grow-0 pb-0">
        {/* {items(t).map((item, index) => (
          <DrawerItem
            key={item.label + index}
            item={item}
            onNavigate={onNavigate}
          />
        ))} */}
      </List>
    </div>
  );
}
