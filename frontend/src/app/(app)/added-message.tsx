"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";

/** The IDs of the spendings confirmed since the app was loaded. Changes only in the browser. */
const confirmed = new Set<string>();

type Props = {
  /** The ID of the new spending. */
  id: string;
  children: ReactNode;
};

/** Confirms a new spending once: neither opening the page again nor going back to it repeats that. */
export function AddedMessage({ id, children }: Props) {
  const [isNew] = useState(() => !confirmed.has(id));

  useEffect(() => {
    // Next.js still remembers the parameter when someone goes back, so the ID is needed too.
    confirmed.add(id);
    window.history.replaceState(null, "", "/");
  }, [id]);

  return (
    isNew && (
      <Alert role="status">
        <AlertDescription className="wrap-anywhere">
          {children}
        </AlertDescription>
      </Alert>
    )
  );
}
