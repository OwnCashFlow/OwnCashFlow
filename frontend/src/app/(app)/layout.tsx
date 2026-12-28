import type { ReactNode } from "react";
import { fetchSession } from "@/session/session";
import { AppHeader } from "./app-header";

/** Around the pages for members of a household. Each page still calls requireSession() itself. */
export default async function AppLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await fetchSession();

  return (
    <>
      <AppHeader isOwner={session?.household?.role === "OWNER"} />
      {children}
    </>
  );
}
