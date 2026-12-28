"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { withFilters } from "@/entries/filters";
import { pathOfTable } from "@/entries/open-year";
import { pathOfPeriod, type Period } from "@/entries/period";
import { useChosenFilters } from "../chosen-filters";
import { filtersOfOneKind, type FilterChoices } from "./filter-fields";

type Props = {
  view: "overview" | "table";
  /** What the overview shows, or would show. */
  period: Period;
  choices: FilterChoices;
};

/** On a PC only: leads from the overview of a period to the table of all years, and back. Keeps the filters that the other one can show. */
export function ViewSwitch({ view, period, choices }: Props) {
  const t = useTranslations("analysis");
  const { chosen, path } = useChosenFilters();
  const ofOverview =
    view === "overview" ? chosen : filtersOfOneKind(choices, chosen);
  // The table always shows both kinds.
  const ofTable = { ...chosen, kind: undefined };

  return (
    <ToggleGroup
      aria-label={t("view")}
      value={[view]}
      variant="outline"
      size="lg"
      spacing={0}
      className="hidden lg:flex"
    >
      <ToggleGroupItem
        value="overview"
        nativeButton={false}
        render={<Link href={pathOfPeriod("/analysis", period, ofOverview)} />}
      >
        {t("overview")}
      </ToggleGroupItem>
      <ToggleGroupItem
        value="table"
        nativeButton={false}
        render={
          <Link
            // The table that is already open keeps its open year.
            href={withFilters(view === "table" ? path : pathOfTable(), ofTable)}
            // Otherwise, each opened year would load the table again.
            prefetch={view === "table" ? false : undefined}
          />
        }
      >
        {t("table")}
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
