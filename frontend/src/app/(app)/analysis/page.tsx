import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { chosenKindIn, type KindParams } from "@/categories/kind";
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
import { EntryTotals } from "../entry-totals";
import { KindSwitch } from "../kind-switch";
import { PeriodHeading } from "../period-heading";
import { Refusal } from "../refusal";
import { CategoryTotals } from "./category-totals";
import { ChosenFilterLine } from "../chosen-filter-line";
import { ChosenFiltersProvider } from "../chosen-filters";
import { FilterDialog } from "./filter-dialog";
import { FilterPanel } from "./filter-panel";
import { FollowedLink } from "../filtered-link";
import { loadFilters } from "./load-filters";
import { OverTime } from "./over-time";
import { RangeForm } from "./range-form";
import { ViewSwitch } from "./view-switch";

type Props = {
  searchParams: Promise<PeriodParams & KindParams & FilterParams>;
};

/** What is left of the income of the period in the address, and where its spendings went or its income came from, for the entries that match its filters. Without a valid period, it leads to the current month. */
export default async function AnalysisPage({ searchParams }: Props) {
  const { household } = await requireSession();
  const params = await searchParams;
  const period = periodIn(params);
  const filters = { ...filtersIn(params), kind: chosenKindIn(params) };
  if (!period) {
    redirect(pathOfPeriod("/analysis", currentPeriod(), filters));
  }
  const kind = filters.kind ?? "SPENDING";
  const part = kind === "INCOME" ? "income" : "spendings";
  // The totals on top are of both kinds, except with a chosen category. "No category" can have entries of both.
  const shown = {
    ...filters,
    kind: filters.categories.length > 0 ? kind : undefined,
  };
  const language = await getLocale();
  const [result, { choices, names, allOffered }] = await Promise.all([
    fetchSummary(household.id, period, shown, intervalOf(period)),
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
          <ViewSwitch view="overview" period={period} choices={choices} />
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
                render={<FollowedLink href={pathOfPeriod("/analysis", choice)} />}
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
              link={FollowedLink}
            />
          )}
          <FilterDialog choices={choices} />
          {names && <ChosenFilterLine names={names} allOffered={allOffered} />}
          {"refusal" in result ? (
            <Refusal reason={result.refusal} />
          ) : (
            <>
              <EntryTotals
                summary={result.summary}
                filters={shown}
                period={period}
                baseCurrency={household.baseCurrency}
              />
              <KindSwitch />
              {result.summary[part].count > 0 ? (
                <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:gap-8">
                  <CategoryTotals
                    totals={result.summary[part].byCategory}
                    kind={kind}
                    period={period}
                    baseCurrency={household.baseCurrency}
                  />
                  <OverTime
                    totals={result.summary[part].overTime ?? []}
                    period={period}
                    baseCurrency={household.baseCurrency}
                  />
                </div>
              ) : (
                // Without any entries, the totals already say so.
                result.summary.count > 0 && (
                  <p className="text-muted-foreground">
                    {t(`none.${kind}.${period.unit}`)}
                  </p>
                )
              )}
            </>
          )}
        </div>
      </main>
    </ChosenFiltersProvider>
  );
}
