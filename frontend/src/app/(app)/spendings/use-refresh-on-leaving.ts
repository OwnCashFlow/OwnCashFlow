import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * After a failure the change may have been made anyway. Going back would show the lists as the browser kept
 * them, without the change, so they are then loaded again. Not earlier: over a lost connection, Next.js
 * would reload the whole page, and the form would lose what was entered.
 */
export function useRefreshOnLeaving() {
  const needed = useRef(false);
  const router = useRouter();
  useEffect(
    () => () => {
      if (needed.current) {
        router.refresh();
      }
    },
    [router],
  );
  return needed;
}
