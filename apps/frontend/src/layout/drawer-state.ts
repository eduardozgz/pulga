import { createContext, useContext } from "react";

export const DrawerStateContext = createContext<{
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  onNavigate: () => void;
}>({
  isOpen: false,
  setIsOpen: () => void 0,
  onNavigate: () => void 0,
});

export const useDrawerState = () => {
  return useContext(DrawerStateContext);
};
