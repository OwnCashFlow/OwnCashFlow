"use client";

import { useState } from "react";
import { withFilters } from "@/entries/filters";
import { useChosenFilters } from "../chosen-filters";
import { FilterDialogFrame } from "../filter-dialog-frame";
import { FilterFields, offeredOnly, type FilterChoices } from "./filter-fields";

type Props = {
  choices: FilterChoices;
};

/** Below the width of a PC: a button that opens a dialog to choose the filters. Applying puts them in the address, where the page reads them. */
export function FilterDialog({ choices }: Props) {
  const { chosen: filters, path, choose } = useChosenFilters();
  const [chosen, setChosen] = useState(filters);

  return (
    <FilterDialogFrame
      address={withFilters(path, filters)}
      onOpen={() => setChosen(filters)}
      onClear={() => setChosen({ ...chosen, categories: [], members: [] })}
      onApply={() => choose(offeredOnly(choices, chosen), "push")}
    >
      <FilterFields choices={choices} chosen={chosen} onChange={setChosen} />
    </FilterDialogFrame>
  );
}
