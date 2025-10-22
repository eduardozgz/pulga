import { createContext, useContext } from "react";

export const AuthContext = createContext<null>(null);

export function useAuth() {
  const auth = useContext(AuthContext);

  // TODOs
  // if (!auth) {
  //   throw new Error("useAuth must be used within an AuthProvider");
  // }
  return auth;
}
