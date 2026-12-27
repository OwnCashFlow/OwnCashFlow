"use client";

import { useEffect, useState, type ReactNode } from "react";

/** The IDs of the entries confirmed since the app was loaded. Changes only in the browser. */
const confirmed = new Set<string>();

type Props = {
  /** The ID of the new entry. */
  id: string;
  children: ReactNode;
};

/** Shows the confirmation of a new entry once: neither opening the page again nor going back to it repeats that. */
export function ShowOnce({ id, children }: Props) {
  const [isNew] = useState(() => !confirmed.has(id));

  useEffect(() => {
    // Next.js still remembers the parameter when someone goes back, so the ID is needed too.
    confirmed.add(id);
    window.history.replaceState(null, "", "/");
  }, [id]);

  return isNew && children;
}
