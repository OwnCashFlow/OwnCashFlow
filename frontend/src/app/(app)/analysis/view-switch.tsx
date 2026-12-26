import Link from "next/link";
import { useTranslations } from "next-intl";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { withFilters, type Filters } from "@/spendings/filters";
import { pathOfPeriod, type Period } from "@/spendings/period";

type Props = {
  view: "overview" | "table";
  /** What the overview shows, or would show. */
  period: Period;
  /** Stay the same in the other view. */
  filters: Filters;
};

/** On a PC only: leads from the overview of a period to the table of all years, and back. */
export function ViewSwitch({ view, period, filters }: Props) {
  const t = useTranslations("analysis");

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
        render={<Link href={pathOfPeriod("/analysis", period, filters)} />}
      >
        {t("overview")}
      </ToggleGroupItem>
      <ToggleGroupItem
        value="table"
        nativeButton={false}
        render={<Link href={withFilters("/analysis/table", filters)} />}
      >
        {t("table")}
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
