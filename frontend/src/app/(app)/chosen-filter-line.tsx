"use client";

import { FilterLine } from "./filter-line";
import { withFilters } from "@/entries/filters";
import { useChosenFilters } from "./chosen-filters";

type Props = {
  /** What the filters of the address are called. */
  names: string;
  /** Whether the panel of the page can show all of them. Only an address typed by hand can have others. */
  allOffered?: boolean;
};

/** Names the chosen categories and members and removes them, but keeps the kind. On a PC only if the panel doesn't already show them all. */
export function ChosenFilterLine({ names, allOffered }: Props) {
  const { chosen, path, choose } = useChosenFilters();
  const without = { ...chosen, categories: [], members: [] };

  return (
    <div className={allOffered ? "lg:hidden" : undefined}>
      <FilterLine
        names={names}
        hrefWithout={withFilters(path, without)}
        onRemove={() => choose(without, "push")}
      />
    </div>
  );
}
