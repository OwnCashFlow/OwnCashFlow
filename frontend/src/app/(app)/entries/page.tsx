import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import type { EntryResponse } from "@/api/generated";
import { buttonVariants } from "@/components/ui/button";
import { ItemGroup } from "@/components/ui/item";
import { fetchEntries, fetchSummary } from "@/entries/entries";
import { filtersIn, type FilterParams } from "@/entries/filters";
import { formatWeekday } from "@/entries/format";
import { limitIn, nextLimit } from "@/entries/limit";
import {
  currentPeriod,
  pathOfPeriod,
  periodIn,
  rangeOf,
  type PeriodParams,
} from "@/entries/period";
import { cn } from "@/lib/utils";
import { requireSession } from "@/session/session";
import { FilterLine } from "../filter-line";
import { loadFilterNames } from "../filter-names";
import { PeriodHeading } from "../period-heading";
import { PeriodTotal } from "../period-total";
import { Refusal } from "../refusal";
import { EntryItem } from "../entry-item";
import { EntryTable } from "./entry-table";

type Props = {
  searchParams: Promise<
    PeriodParams & FilterParams & { limit?: string | string[] }
  >;
};

/** The newest entries that match the period and the filters in the address. Without a valid period, it leads to the current month. */
export default async function EntriesPage({ searchParams }: Props) {
  const { household } = await requireSession();
  const params = await searchParams;
  const period = periodIn(params);
  const filters = filtersIn(params);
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
  const isSeveralYears = from.slice(0, 4) !== to.slice(0, 4);
  const t = await getTranslations("entries");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-8 lg:max-w-7xl">
      <PeriodHeading page="/entries" period={period} filters={filters} />
      {filterNames && (
        <FilterLine
          names={filterNames}
          hrefWithout={pathOfPeriod("/entries", period)}
        />
      )}
      {"refusal" in total ? (
        <Refusal reason={total.refusal} />
      ) : "refusal" in list ? (
        <Refusal reason={list.refusal} />
      ) : (
        <>
          <PeriodTotal
            summary={total.summary.spendings}
            period={period}
            baseCurrency={household.baseCurrency}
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
          {total.summary.spendings.count > limit && (
            // In the address, so that Back from an entry returns to the same list. Replaces the shorter list,
            // so that Back from here doesn't go through all of them.
            <Link
              href={`${pathOfPeriod("/entries", period, filters)}&limit=${nextLimit(limit)}`}
              replace
              scroll={false}
              prefetch={false}
              // Without cn, the transparent border of all buttons wins.
              className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
            >
              {t("showMore")}
            </Link>
          )}
        </>
      )}
    </main>
  );
}

/** Keeps the order of the backend. */
function byDay(entries: EntryResponse[]): [string, EntryResponse[]][] {
  return [...Map.groupBy(entries, ({ date }) => date)];
}
