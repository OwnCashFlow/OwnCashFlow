"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  logFilterPairs,
  NO_LOG_FILTERS,
  pathOfLog,
  type LogFilters,
} from "@/log/filters";
import type { Choice } from "../choice-field";
import { FilterPanelFrame } from "../filter-panel-frame";
import { useChosenLogFilters } from "./chosen-log-filters";
import { LogFilterFields, withDaysOf } from "./log-filter-fields";

type Props = {
  members: Choice[];
};

/**
 * The filters beside the log on a PC. Each click puts them in the address at once, where the page reads them. The days
 * have a button, because the browser reports every digit someone types.
 */
export function LogFilterPanel({ members }: Props) {
  const t = useTranslations("analysis");
  const { chosen, choose } = useChosenLogFilters();
  const form = useRef<HTMLFormElement>(null);
  const [timesCleared, setTimesCleared] = useState(0);

  /** Also takes days that were typed but not yet shown, unless they are unfinished. */
  function apply(clicked: LogFilters) {
    if (form.current?.checkValidity()) {
      choose(withDaysOf(form.current, clicked, members));
    } else {
      choose(clicked);
    }
  }

  return (
    <FilterPanelFrame
      onClear={() => {
        // The address may already be without filters, while typed days are still in the fields.
        setTimesCleared(timesCleared + 1);
        choose(NO_LOG_FILTERS);
      }}
    >
      {/* Leaves the layout to the panel. */}
      <form
        ref={form}
        action="/log"
        className="contents"
        onSubmit={(event) => {
          event.preventDefault();
          apply(chosen);
        }}
      >
        <LogFilterFields
          members={members}
          chosen={chosen}
          onChange={apply}
          daysKey={`${timesCleared} ${pathOfLog(chosen)}`}
        >
          <Button
            type="submit"
            variant="outline"
            size="lg"
            className="self-start"
          >
            {t("show")}
          </Button>
        </LogFilterFields>
        {/* For days sent before React runs, which would otherwise remove the other filters. */}
        {logFilterPairs({ ...chosen, from: undefined, to: undefined }).map(
          ([name, value]) => (
            <input key={name + value} type="hidden" name={name} value={value} />
          ),
        )}
      </form>
    </FilterPanelFrame>
  );
}
