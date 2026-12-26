"use client";

import { FilterLine } from "../filter-line";
import { useChosenFilters } from "./chosen-filters";

type Props = {
  /** What the filters of the address are called. */
  names: string;
  /** Whether the panel can show all of them. Only an address typed by hand can have others. */
  allOffered: boolean;
};

/** Names the filters and removes them. On a PC only if the panel doesn't already show them all. */
export function ChosenFilterLine({ names, allOffered }: Props) {
  const { path } = useChosenFilters();

  return (
    <div className={allOffered ? "lg:hidden" : undefined}>
      <FilterLine names={names} hrefWithout={path} />
    </div>
  );
}
