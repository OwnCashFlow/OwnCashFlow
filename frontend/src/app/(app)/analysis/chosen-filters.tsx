"use client";

import {
  createContext,
  useContext,
  useOptimistic,
  type ReactNode,
} from "react";
import type { Filters } from "@/spendings/filters";

type ChosenFilters = {
  /** Those of the last click while its results load, and otherwise those of the address. */
  chosen: Filters;
  /** Only in the transition that loads the results. */
  setChosen: (chosen: Filters) => void;
};

const Context = createContext<ChosenFilters | undefined>(undefined);

type Props = {
  /** Those in the address. */
  filters: Filters;
  children: ReactNode;
};

/** Lets the links to the other view know about a click in the panel before its results arrive, so that it isn't lost. */
export function ChosenFiltersProvider({ filters, children }: Props) {
  const [chosen, setChosen] = useOptimistic(filters);

  return <Context value={{ chosen, setChosen }}>{children}</Context>;
}

export function useChosenFilters(): ChosenFilters {
  const value = useContext(Context);
  if (!value) {
    throw new Error("ChosenFiltersProvider is missing around this component.");
  }
  return value;
}
