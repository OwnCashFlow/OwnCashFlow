import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { fetchSummary } from "@/entries/entries";
import { filtersIn, type FilterParams } from "@/entries/filters";
import {
  currentPeriod,
  intervalOf,
  pathOfPeriod,
  periodIn,
  toCustom,
  toMonth,
  toYear,
  type PeriodParams,
} from "@/entries/period";
import { requireSession } from "@/session/session";
import { PeriodHeading } from "../period-heading";
import { PeriodTotal } from "../period-total";
import { Refusal } from "../refusal";
import { CategoryTotals } from "./category-totals";
import { ChosenFilterLine } from "../chosen-filter-line";
import { ChosenFiltersProvider } from "../chosen-filters";
import { FilterDialog } from "./filter-dialog";
import { FilterPanel } from "./filter-panel";
import { FilteredLink } from "../filtered-link";
import { loadFilters } from "./load-filters";
import { OverTime } from "./over-time";
import { RangeForm } from "./range-form";
import { ViewSwitch } from "./view-switch";

type Props = {
  searchParams: Promise<PeriodParams & FilterParams>;
};

/** Where the money of the period in the address went, for the entries that match its filters. Without a valid period, it leads to the current month. */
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
    fetchSummary(household.id, period, filters, intervalOf(period)),
    loadFilters(household.id, filters, language),
  ]);
  const t = await getTranslations("analysis");
  const tMenu = await getTranslations("menu");

  return (
    <ChosenFiltersProvider
      path={pathOfPeriod("/analysis", period)}
      filters={filters}
    >
      {/* CSS chooses between the panel and the dialog, so that nothing jumps while loading. */}
      <main className="mx-auto flex w-full max-w-2xl gap-8 px-4 sm:px-8 lg:max-w-7xl">
        <FilterPanel choices={choices} />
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
                render={<FilteredLink href={pathOfPeriod("/analysis", choice)} />}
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
              link={FilteredLink}
            />
          )}
          <FilterDialog filters={filters} choices={choices} />
          {names && <ChosenFilterLine names={names} allOffered={allOffered} />}
          {"refusal" in result ? (
            <Refusal reason={result.refusal} />
          ) : (
            <>
              <PeriodTotal
                summary={result.summary.spendings}
                period={period}
                baseCurrency={household.baseCurrency}
              />
              {result.summary.spendings.count > 0 && (
                <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:gap-8">
                  <CategoryTotals
                    totals={result.summary.spendings.byCategory}
                    period={period}
                    baseCurrency={household.baseCurrency}
                  />
                  <OverTime
                    totals={result.summary.spendings.overTime ?? []}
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
