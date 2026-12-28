"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { withFilters } from "@/entries/filters";
import { pathOfTable } from "@/entries/open-year";
import { pathOfPeriod, type Period } from "@/entries/period";
import { useChosenFilters } from "../chosen-filters";

type Props = {
  view: "overview" | "table";
  /** What the overview shows, or would show. */
  period: Period;
};

/** On a PC only: leads from the overview of a period to the table of all years, and back. Keeps the filters. */
export function ViewSwitch({ view, period }: Props) {
  const t = useTranslations("analysis");
  const { chosen, path } = useChosenFilters();
  // The table shows only spendings, so categories for income would leave it empty.
  const ofTable = {
    ...chosen,
    kind: undefined,
    categories: chosen.kind === "INCOME" ? [] : chosen.categories,
  };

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
        render={<Link href={pathOfPeriod("/analysis", period, chosen)} />}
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
