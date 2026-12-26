import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { requireSession } from "@/session/session";
import { filtersIn, type FilterParams } from "@/spendings/filters";
import {
  currentPeriod,
  pathOfPeriod,
  periodIn,
  toCustom,
  toMonth,
  toYear,
  type PeriodParams,
} from "@/spendings/period";
import { fetchSummary } from "@/spendings/spendings";
import { FilterLine } from "../filter-line";
import { PeriodHeading } from "../period-heading";
import { PeriodTotal } from "../period-total";
import { Refusal } from "../refusal";
import { CategoryTotals } from "./category-totals";
import { ChosenFiltersProvider } from "./chosen-filters";
import { FilterDialog } from "./filter-dialog";
import { FilterPanel } from "./filter-panel";
import { loadFilters } from "./load-filters";
import { OverTime } from "./over-time";
import { RangeForm } from "./range-form";
import { ViewSwitch } from "./view-switch";

type Props = {
  searchParams: Promise<PeriodParams & FilterParams>;
};

/** Where the money of the period in the address went, for the spendings that match its filters. Without a valid period, it leads to the current month. */
export default async function AnalysisPage({ searchParams }: Props) {
  const { household } = await requireSession();
  const params = await searchParams;
  const period = periodIn(params);
  const filters = filtersIn(params);
  if (!period) {
    redirect(pathOfPeriod("/analysis", currentPeriod(), filters));
  }
  const language = await getLocale();
  const [result, { choices, names, allOffered }] = await Promise.all([
    fetchSummary(household.id, period, filters),
    loadFilters(household.id, filters, language),
  ]);
  const path = pathOfPeriod("/analysis", period);
  const t = await getTranslations("analysis");
  const tMenu = await getTranslations("menu");

  return (
    <ChosenFiltersProvider filters={filters}>
      {/* CSS chooses between the panel and the dialog, so that nothing jumps while loading. */}
      <main className="mx-auto flex w-full max-w-2xl gap-8 px-4 sm:px-8 lg:max-w-7xl">
        <FilterPanel path={path} choices={choices} />
        <div className="flex min-w-0 flex-1 flex-col gap-6 py-4 sm:py-8">
          <ViewSwitch view="overview" period={period} />
          <ToggleGroup
            aria-label={t("period")}
            value={[period.unit]}
            variant="outline"
            size="lg"
            spacing={0}
            className="w-full"
          >
            {[toMonth(period), toYear(period), toCustom(period)].map((choice) => (
              <ToggleGroupItem
                key={choice.unit}
                value={choice.unit}
                className="flex-1"
                nativeButton={false}
                render={<Link href={pathOfPeriod("/analysis", choice, filters)} />}
              >
                {t(choice.unit)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {period.unit === "custom" ? (
            <>
              {/* The fields already show the period, so only screen readers need a heading. */}
              <h1 className="sr-only">{tMenu("analysis")}</h1>
              <RangeForm period={period} filters={filters} />
            </>
          ) : (
            <PeriodHeading
              page="/analysis"
              period={period}
              filters={filters}
            />
          )}
          <FilterDialog path={path} filters={filters} choices={choices} />
          {names && (
            // The panel already shows them, except unknown ones, which only an address typed by hand can have.
            <div className={allOffered ? "lg:hidden" : undefined}>
              <FilterLine names={names} hrefWithout={path} />
            </div>
          )}
          {"refusal" in result ? (
            <Refusal reason={result.refusal} />
          ) : (
            <>
              <PeriodTotal
                summary={result.summary}
                period={period}
                baseCurrency={household.baseCurrency}
              />
              {result.summary.count > 0 && (
                <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:gap-8">
                  <CategoryTotals
                    totals={result.summary.byCategory}
                    period={period}
                    filters={filters}
                    baseCurrency={household.baseCurrency}
                  />
                  <OverTime
                    totals={result.summary.overTime}
                    period={period}
                    baseCurrency={household.baseCurrency}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </ChosenFiltersProvider>
  );
}
