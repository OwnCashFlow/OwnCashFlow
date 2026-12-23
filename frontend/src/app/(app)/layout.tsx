import type { ReactNode } from "react";
import { AppHeader } from "./app-header";

/** Around the pages for members of a household. Each page still calls requireSession() itself. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AppHeader />
      {children}
    </>
  );
}
