import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import type { EntryResponse } from "@/api/generated";
import { chosenKindIn, type KindParams } from "@/categories/kind";
import { ItemGroup } from "@/components/ui/item";
import { fetchEntries, fetchSummary } from "@/entries/entries";
import {
  filtersIn,
  searchIn,
  type FilterParams,
  type SearchParams,
} from "@/entries/filters";
import { formatWeekday } from "@/entries/format";
import { limitIn, nextLimit } from "@/entries/limit";
import {
  currentPeriod,
  pathOfPeriod,
  periodIn,
  rangeOf,
  type PeriodParams,
} from "@/entries/period";
import { requireSession } from "@/session/session";
import { ChosenFilterLine } from "../chosen-filter-line";
import { ChosenFiltersProvider } from "../chosen-filters";
import { loadFilterNames } from "../filter-names";
import { FollowedLink } from "../filtered-link";
import { PeriodHeading } from "../period-heading";
import { Refusal } from "../refusal";
import { EntryItem } from "../entry-item";
import { EntryTotals } from "../entry-totals";
import { KindSwitch } from "../kind-switch";
import { DownloadEntries } from "./download-entries";
import { EntryTable } from "./entry-table";
import { SearchForm } from "./search-form";
import { SearchHeading } from "./search-heading";
import { ShowMore } from "./show-more";

type Props = {
  searchParams: Promise<
    PeriodParams &
      KindParams &
      FilterParams &
      SearchParams & { limit?: string | string[] }
  >;
};

/** The newest entries that match the period, the kind and the filters in the address, and their totals. A search covers all dates, and the period is where it leads back to. Without a valid period, it leads to the current month. */
export default async function EntriesPage({ searchParams }: Props) {
  const { household } = await requireSession();
  const params = await searchParams;
  const period = periodIn(params);
  const search = searchIn(params);
  const filters = {
    ...filtersIn(params),
    kind: chosenKindIn(params),
    search,
  };
  if (!period) {
    redirect(pathOfPeriod("/entries", currentPeriod(), filters));
  }
  const limit = limitIn(params.limit);
  const language = await getLocale();
  const [list, total, filterNames] = await Promise.all([
    fetchEntries(household.id, period, filters, limit),
    fetchSummary(household.id, period, filters),
    loadFilterNames(household.id, filters, language),
  ]);
  const { from, to } = rangeOf(period);
  const isSeveralYears = !!search || from.slice(0, 4) !== to.slice(0, 4);

  return (
    <ChosenFiltersProvider
      path={pathOfPeriod("/entries", period)}
      filters={filters}
    >
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-8 lg:max-w-7xl">
        <SearchForm />
        {search ? (
          <SearchHeading search={search} />
        ) : (
          <PeriodHeading page="/entries" period={period} link={FollowedLink} />
        )}
        <KindSwitch withAll />
        {filterNames && <ChosenFilterLine names={filterNames} />}
        {"refusal" in total ? (
          <Refusal reason={total.refusal} />
        ) : "refusal" in list ? (
          <Refusal reason={list.refusal} />
        ) : (
          <>
            <EntryTotals
              summary={total.summary}
              filters={filters}
              period={period}
              baseCurrency={household.baseCurrency}
              action={
                <DownloadEntries
                  address={pathOfPeriod("/entries", period, filters)}
                  count={total.summary.count}
                />
              }
            />
            {/* Both layouts are on the page and CSS chooses one, so that nothing jumps while loading. */}
            {byDay(list.entries).map(([day, ofDay]) => (
              <section key={day} className="flex flex-col gap-2 lg:hidden">
                <h2 className="font-medium text-muted-foreground">
                  {formatWeekday(day, language, isSeveralYears)}
                </h2>
                <ItemGroup className="gap-2">
                  {ofDay.map((entry) => (
                    <EntryItem
                      key={entry.id}
                      entry={entry}
                      baseCurrency={household.baseCurrency}
                    />
                  ))}
                </ItemGroup>
              </section>
            ))}
            {list.entries.length > 0 && (
              <div className="hidden lg:block">
                <EntryTable
                  entries={list.entries}
                  baseCurrency={household.baseCurrency}
                />
              </div>
            )}
            {total.summary.count > limit && <ShowMore limit={nextLimit(limit)} />}
          </>
        )}
      </main>
    </ChosenFiltersProvider>
  );
}

/** Keeps the order of the backend. */
function byDay(entries: EntryResponse[]): [string, EntryResponse[]][] {
  return [...Map.groupBy(entries, ({ date }) => date)];
}
