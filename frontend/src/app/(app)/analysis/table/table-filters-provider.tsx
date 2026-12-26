"use client";

import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import type { Filters } from "@/spendings/filters";
import { openYearIn, pathOfTable } from "@/spendings/open-year";
import { ChosenFiltersProvider } from "../chosen-filters";

type Props = {
  /** Those in the address. */
  filters: Filters;
  children: ReactNode;
};

/** Reads the open year in the browser, because opening one changes the address without asking the server. */
export function TableFiltersProvider({ filters, children }: Props) {
  const openYear = openYearIn(useSearchParams().toString());

  return (
    <ChosenFiltersProvider path={pathOfTable(openYear)} filters={filters}>
      {children}
    </ChosenFiltersProvider>
  );
}
