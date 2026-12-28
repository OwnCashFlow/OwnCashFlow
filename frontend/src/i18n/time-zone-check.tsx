"use client";

import { startTransition, useEffect } from "react";
import { rememberTimeZone } from "./actions";

/** For pages with times. Tells the server the time zone of the browser if the page was made with another one. */
export function TimeZoneCheck({ used }: { used: string }) {
  // Runs again only when the page comes with another time zone, so a browser without cookies asks only once.
  useEffect(() => {
    const { timeZone } = new Intl.DateTimeFormat().resolvedOptions();
    if (timeZone && timeZone !== used) {
      startTransition(async () => {
        try {
          await rememberTimeZone(timeZone);
        } catch {
          // Over a lost connection, the page stays as it is. The next visit tries again.
        }
      });
    }
  }, [used]);

  return null;
}
