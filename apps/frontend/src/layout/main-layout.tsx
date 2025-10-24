import { useEffect, useState } from "react";
import { Drawer, useMediaQuery } from "@mui/material";
import { Outlet } from "react-router";

import DrawerContent from "./drawer-content";
import { DrawerStateContext } from "./drawer-state";

const drawerWidth = 299;

export default function MainLayout() {
  const [isDrawerOpen, setIsDrawerOpen] = useState(true);
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down("md"));

  useEffect(() => {
    if (isMobile) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsDrawerOpen(false);
    }
  }, [isMobile]);

  return (
    <DrawerStateContext.Provider
      value={{ isOpen: isDrawerOpen, setIsOpen: setIsDrawerOpen }}
    >
      <div className="flex bg-background-default">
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
          <DrawerContent onNavigate={() => setIsDrawerOpen(false)} />
        </Drawer>

        <div className="bg-background flex flex-1 flex-col">
          <Outlet />
        </div>
      </div>
    </DrawerStateContext.Provider>
  );
}
