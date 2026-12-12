import { BrowserRouter, Route, Routes } from "react-router";

import { ProtectedRoute } from "./components/ProtectedRoute";
import MainLayout from "./layout/main-layout";
import { NavigationBlockerProvider } from "./lib/navigation";
import Home from "./pages/home";
import Login from "./pages/login";
import Movies from "./pages/movies";
import SeeDetails from "./pages/movies/components/SeeDetails";
import MovieEdit from "./pages/movies/edit";
import WatchMovie from "./pages/movies/watch";
import NotAuthorized from "./pages/not-authorized";
import NotFound from "./pages/not-found";
import Rooms from "./pages/rooms";
import CreateRoomDialog from "./pages/rooms/CreateRoomDialog";
import Room from "./pages/rooms/room";
import Users from "./pages/users";
import UserEdit from "./pages/users/edit";
import { routes } from "./routes";

// The path of the <base> tag of index.html. Without the final slash, the
// address "/pulga" matches as well as "/pulga/".
const basename = new URL(document.baseURI).pathname.replace(/\/$/, "");

function Router() {
  return (
    <BrowserRouter basename={basename}>
      <NavigationBlockerProvider>
        <Routes>
          <Route path={routes.$path()} element={<MainLayout />}>
            <Route
              index
              element={
                <ProtectedRoute requiredPermissions={["BASIC"]}>
                  <Home />
                </ProtectedRoute>
              }
            />
            <Route
              path={routes.movies.$path()}
              element={
                <ProtectedRoute requiredPermissions={["BASIC"]}>
                  <Movies />
                </ProtectedRoute>
              }
            >
              <Route
                path={routes.movies.details.$path()}
                element={<SeeDetails />}
              />
            </Route>
            <Route
              path={routes.movies.edit.$path()}
              element={
                <ProtectedRoute requiredPermissions={["PROCESSOR"]}>
                  <MovieEdit />
                </ProtectedRoute>
              }
            />
            <Route
              path={routes.movies.watch.$path()}
              element={
                <ProtectedRoute requiredPermissions={["BASIC"]}>
                  <WatchMovie />
                </ProtectedRoute>
              }
            />
            <Route
              path={routes.rooms.$path()}
              element={
                <ProtectedRoute requiredPermissions={["BASIC"]}>
                  <Rooms />
                </ProtectedRoute>
              }
            >
              <Route
                path={routes.rooms.create.$path()}
                element={<CreateRoomDialog />}
              />
            </Route>
            <Route
              path={routes.rooms.details.$path()}
              element={
                <ProtectedRoute requiredPermissions={["BASIC"]}>
                  <Room />
                </ProtectedRoute>
              }
            />
            <Route
              path={routes.users.$path()}
              element={
                <ProtectedRoute requiredPermissions={["ADMIN"]}>
                  <Users />
                </ProtectedRoute>
              }
            />
            <Route
              path={routes.users.edit.$path()}
              element={
                <ProtectedRoute requiredPermissions={["ADMIN"]}>
                  <UserEdit />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path={routes.login.$path()} element={<Login />} />
          <Route
            path={routes.notAuthorized.$path()}
            element={<NotAuthorized />}
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </NavigationBlockerProvider>
    </BrowserRouter>
  );
}

export default Router;
