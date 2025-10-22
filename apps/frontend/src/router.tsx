import { BrowserRouter, Route, Routes } from "react-router";

import { ProtectedRoute } from "./components/ProtectedRoute";
import MainLayout from "./layout/main-layout";
import Home from "./pages/home";
import Login from "./pages/login";
import NotFound from "./pages/not-found";
import { routes } from "./routes";

function Router() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path={routes.$path()} element={<MainLayout />}>
          <Route
            index
            element={
              <ProtectedRoute>
                <Home />
              </ProtectedRoute>
            }
          />
        </Route>
        {/* Login - outside main layout */}
        <Route path={routes.login.$path()} element={<Login />} />

        {/* 404 - catch all */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}

export default Router;
