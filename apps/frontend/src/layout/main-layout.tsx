import { useState } from "react";
import { Drawer, useMediaQuery } from "@mui/material";
import { Outlet } from "react-router";

import DrawerContent from "./drawer-content";
import { DrawerStateContext } from "./drawer-state";

const drawerWidth = 299;

export default function MainLayout() {
  const isMobile = useMediaQuery("@media (max-width:899.95px)");
  const [isDrawerOpen, setIsDrawerOpen] = useState(!isMobile);

  return (
    <DrawerStateContext.Provider
      value={{ isOpen: isDrawerOpen, setIsOpen: setIsDrawerOpen }}
    >
      <div className="flex">
        <Drawer
          sx={{
            flexShrink: 0,
            "& .MuiDrawer-paper": {
              width: drawerWidth,
              boxSizing: "border-box",
              padding: 1,
            },
          }}
          style={isDrawerOpen && !isMobile ? { width: drawerWidth } : {}}
          variant={isMobile ? "temporary" : "persistent"}
          anchor="left"
          open={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
        >
          <DrawerContent />
        </Drawer>

        <div className="bg-background flex min-h-screen min-w-0 grow flex-col">
          <Outlet />
        </div>
      </div>
    </DrawerStateContext.Provider>
  );
}
