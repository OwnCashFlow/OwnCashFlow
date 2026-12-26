import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { fetchCategories } from "@/categories/categories";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { fetchMembers } from "@/household/members";
import { requireSession } from "@/session/session";
import {
  filterEntries,
  filtersIn,
  NO_CATEGORY,
  type FilterParams,
} from "@/spendings/filters";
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
import { filterNames } from "../filter-names";
import { PeriodHeading } from "../period-heading";
import { PeriodTotal } from "../period-total";
import { Refusal } from "../refusal";
import { CategoryTotals } from "./category-totals";
import { FilterDialog } from "./filter-dialog";
import { offeredOnly } from "./filter-fields";
import { FilterPanel } from "./filter-panel";
import { OverTime } from "./over-time";
import { RangeForm } from "./range-form";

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
  const [result, categories, members] = await Promise.all([
    fetchSummary(household.id, period, filters),
    fetchCategories(household.id, language),
    fetchMembers(household.id, language),
  ]);
  const names = await filterNames(filters, categories, members);
  const t = await getTranslations("analysis");
  const tMenu = await getTranslations("menu");
  const tSpendings = await getTranslations("spendings");
  // Old spendings can have archived categories and inactive members.
  const choices = {
    categories: [
      ...categories.filter(({ archived }) => !archived),
      { id: NO_CATEGORY, name: tSpendings("noCategory") },
      ...categories.filter(({ archived }) => archived),
    ].map(({ id, name }) => ({ id, name })),
    members: [
      ...members.filter(({ active }) => active),
      ...members.filter(({ active }) => !active),
    ].map(({ userId, displayName }) => ({ id: userId, name: displayName })),
  };
  const offered = offeredOnly(choices, filters);
  const allOffered =
    filterEntries(offered).length === filterEntries(filters).length;

  return (
    // CSS chooses between the panel and the dialog, so that nothing jumps while loading.
    <main className="mx-auto flex w-full max-w-2xl gap-8 px-4 sm:px-8 lg:max-w-7xl">
      <FilterPanel period={period} filters={filters} choices={choices} />
      <div className="flex min-w-0 flex-1 flex-col gap-6 py-4 sm:py-8">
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
        <FilterDialog period={period} filters={filters} choices={choices} />
        {names && (
          // The panel already shows them, except unknown ones, which only an address typed by hand can have.
          <div className={allOffered ? "lg:hidden" : undefined}>
            <FilterLine
              names={names}
              hrefWithout={pathOfPeriod("/analysis", period)}
            />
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
  );
}
