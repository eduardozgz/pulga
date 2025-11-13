import { createContext, useContext } from "react";

export const ShowControlsContext = createContext<boolean>(false);

export const useShowControlsContext = () => useContext(ShowControlsContext);
