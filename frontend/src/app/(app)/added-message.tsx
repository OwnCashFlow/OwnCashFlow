"use client";

import { useEffect, type ReactNode } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";

/** Confirms a new spending once: opening the page again, as phones do with old tabs, doesn't repeat it. */
export function AddedMessage({ children }: { children: ReactNode }) {
  useEffect(() => window.history.replaceState(null, "", "/"), []);

  return (
    <Alert role="status">
      <AlertDescription className="wrap-anywhere">{children}</AlertDescription>
    </Alert>
  );
}
