import { createContext, useContext } from "react";

export const DragContext = createContext<{ wasDragged: () => boolean }>({
  wasDragged: () => false,
});

export const useDragContext = () => useContext(DragContext);
