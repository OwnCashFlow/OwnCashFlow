"use client";

import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import type { Filters } from "@/spendings/filters";
import { openYearsIn, pathOfTable } from "@/spendings/open-years";
import { ChosenFiltersProvider } from "../chosen-filters";

type Props = {
  /** Those in the address. */
  filters: Filters;
  children: ReactNode;
};

/** Reads the open years in the browser, because opening one changes the address without asking the server. */
export function TableFiltersProvider({ filters, children }: Props) {
  const openYears = openYearsIn(useSearchParams().toString());

  return (
    <ChosenFiltersProvider path={pathOfTable(openYears)} filters={filters}>
      {children}
    </ChosenFiltersProvider>
  );
}
