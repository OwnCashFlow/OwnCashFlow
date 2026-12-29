"use client";

import { useState } from "react";
import { NO_LOG_FILTERS, pathOfLog } from "@/log/filters";
import type { Choice } from "../choice-field";
import { FilterDialogFrame } from "../filter-dialog-frame";
import { useChosenLogFilters } from "./chosen-log-filters";
import { LogFilterFields, withDaysOf } from "./log-filter-fields";

type Props = {
  members: Choice[];
};

/** The filters of the log below the width of a PC. Applying puts them in the address, where the page reads them. */
export function LogFilterDialog({ members }: Props) {
  const { chosen: filters, choose } = useChosenLogFilters();
  const [chosen, setChosen] = useState(filters);
  const [timesCleared, setTimesCleared] = useState(0);

  return (
    <FilterDialogFrame
      address={pathOfLog(filters)}
      onOpen={() => setChosen(filters)}
      onClear={() => {
        setChosen(NO_LOG_FILTERS);
        setTimesCleared(timesCleared + 1);
      }}
      onApply={(form) => choose(withDaysOf(form, chosen, members), "push")}
    >
      <LogFilterFields
        members={members}
        chosen={chosen}
        onChange={setChosen}
        daysKey={String(timesCleared)}
      />
    </FilterDialogFrame>
  );
}
