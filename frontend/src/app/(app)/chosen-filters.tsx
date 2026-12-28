"use client";

import {
  createContext,
  startTransition,
  useContext,
  useOptimistic,
  useTransition,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { withFilters, type Filters } from "@/entries/filters";

type ChosenFilters = {
  /** Those of the last click while its results load, and otherwise those of the address. */
  chosen: Filters;
  /** The address of the page without filters. It also follows a click at once. */
  path: string;
  /**
   * Puts the filters in the address, and loads the results. Replaces the address, so that Back leaves the page
   * instead of undoing each click, or adds a step for Back.
   */
  choose: (chosen: Filters, history?: "replace" | "push") => void;
  /** Leads to another address of the page and loads its results. Keeps the filters, and adds a step for Back. */
  openPath: (path: string) => void;
  /** Changes the rest of the address. Loads nothing, so it is only for what the page can show without the server. */
  changePath: (path: string) => void;
};

const Context = createContext<ChosenFilters | undefined>(undefined);

type Address = {
  path: string;
  filters: Filters;
  /** Whether what is still loading adds a step for Back. */
  isNewStep?: boolean;
};

type Props = {
  /** The address of the page without filters. */
  path: string;
  /** Those in the address. */
  filters: Filters;
  children: ReactNode;
};

/** Lets everything that changes the address know about clicks before their results arrive, so that none is lost. */
export function ChosenFiltersProvider({ path, filters, children }: Props) {
  const router = useRouter();
  const [address, setAddress] = useOptimistic<Address>({ path, filters });
  const [isLoading, startLoading] = useTransition();

  function load(
    next: { path: string; filters: Filters },
    history: "replace" | "push" = "replace",
  ) {
    // A click takes the place of one that is still loading, so it has to add the step of that one.
    const isNewStep = history === "push" || address.isNewStep;
    startLoading(() => {
      setAddress({ ...next, isNewStep });
      router[isNewStep ? "push" : "replace"](withFilters(next.path, next.filters), { scroll: false });
    });
  }

  function changePath(nextPath: string) {
    const next = { path: nextPath, filters: address.filters };
    if (isLoading) {
      // Changing only the address would stop the loading, and the filter clicked before would be lost.
      load(next);
      return;
    }
    startTransition(() => {
      setAddress(next);
      window.history.replaceState(
        null,
        "",
        withFilters(next.path, next.filters),
      );
    });
  }

  return (
    <Context
      value={{
        chosen: address.filters,
        path: address.path,
        choose: (chosen, history) =>
          load({ path: address.path, filters: chosen }, history),
        openPath: (path) => load({ path, filters: address.filters }, "push"),
        changePath,
      }}
    >
      {children}
    </Context>
  );
}

export function useChosenFilters(): ChosenFilters {
  const value = useContext(Context);
  if (!value) {
    throw new Error("ChosenFiltersProvider is missing around this component.");
  }
  return value;
}
