"use client";

import type { Filters } from "@/entries/filters";
import { useChosenFilters } from "../chosen-filters";
import { FilterPanelFrame } from "../filter-panel-frame";
import { FilterFields, offeredOnly, type FilterChoices } from "./filter-fields";

type Props = {
  choices: FilterChoices;
};

/** The filters beside the results on a PC. Each click puts them in the address at once, where the page reads them. */
export function FilterPanel({ choices }: Props) {
  const { chosen, choose } = useChosenFilters();

  function apply(clicked: Filters) {
    choose(offeredOnly(choices, clicked));
  }

  return (
    <FilterPanelFrame
      onClear={() => apply({ ...chosen, categories: [], members: [] })}
    >
      <FilterFields choices={choices} chosen={chosen} onChange={apply} />
    </FilterPanelFrame>
  );
}
