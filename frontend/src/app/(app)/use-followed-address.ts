import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";

/**
 * Keeps track of what the address of a page says, also after clicks whose results are still loading, so that the next
 * click can build on them and none is lost.
 */
export function useFollowedAddress<Address>(
  /** What the address says. */
  current: Address,
  toHref: (address: Address) => string,
) {
  const router = useRouter();
  const [{ address, isNewStep }, setLatest] = useOptimistic<{
    address: Address;
    /** Whether what is still loading adds a step for Back. */
    isNewStep?: boolean;
  }>({ address: current });
  const [isLoading, startLoading] = useTransition();

  /** Replaces the address, so that Back leaves the page instead of undoing each click, or adds a step for Back. */
  function load(next: Address, history: "replace" | "push" = "replace") {
    // A click takes the place of one that is still loading, so it has to add the step of that one.
    const addsStep = history === "push" || isNewStep;
    startLoading(() => {
      setLatest({ address: next, isNewStep: addsStep });
      router[addsStep ? "push" : "replace"](toHref(next), { scroll: false });
    });
  }

  return {
    /** That of the last click while its results load, and otherwise the current one. */
    address,
    isLoading,
    load,
    /** Follows a change of the address that loads nothing. Only inside a transition. */
    follow: (next: Address) => setLatest({ address: next }),
  };
}
