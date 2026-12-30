import React, { createContext, useContext } from "react";

export const HeaderStatusContext = createContext<React.ReactNode>(null);

export function HeaderStatus() {
  return useContext(HeaderStatusContext);
}
