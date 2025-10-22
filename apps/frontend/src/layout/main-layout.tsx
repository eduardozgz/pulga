import { useState } from "react";
import { Drawer } from "@mui/material";
import { Outlet } from "react-router";

import DrawerContent from "./drawer-content";

export default function MainLayout() {
  // const navigate = useNavigate();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  // const { isAuthenticated } = useAuth();

  // TODO
  // useEffect(() => {
  //   if (!isAuthenticated) {
  //     void navigate(routes.login.$path());
  //   }
  // }, [isAuthenticated, navigate]);

  return (
    <div className="flex">
      <Drawer
        variant="persistent"
        anchor="left"
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
      >
        <DrawerContent onNavigate={() => setIsDrawerOpen(false)} />
      </Drawer>

      <div className="bg-background flex-1">
        <div className="p-3">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
