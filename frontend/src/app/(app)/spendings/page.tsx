import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import type { SpendingResponse } from "@/api/generated";
import { buttonVariants } from "@/components/ui/button";
import { ItemGroup } from "@/components/ui/item";
import { cn } from "@/lib/utils";
import { requireSession } from "@/session/session";
import { filtersIn, type FilterParams } from "@/spendings/filters";
import { formatWeekday } from "@/spendings/format";
import { limitIn, nextLimit } from "@/spendings/limit";
import {
  currentPeriod,
  pathOfPeriod,
  periodIn,
  rangeOf,
  type PeriodParams,
} from "@/spendings/period";
import { fetchSpendings, fetchSummary } from "@/spendings/spendings";
import { FilterLine } from "../filter-line";
import { loadFilterNames } from "../filter-names";
import { PeriodHeading } from "../period-heading";
import { PeriodTotal } from "../period-total";
import { Refusal } from "../refusal";
import { SpendingItem } from "../spending-item";
import { SpendingTable } from "./spending-table";

type Props = {
  searchParams: Promise<
    PeriodParams & FilterParams & { limit?: string | string[] }
  >;
};

/** The newest spendings that match the period and the filters in the address. Without a valid period, it leads to the current month. */
export default async function SpendingsPage({ searchParams }: Props) {
  const { household } = await requireSession();
  const params = await searchParams;
  const period = periodIn(params);
  const filters = filtersIn(params);
  if (!period) {
    redirect(pathOfPeriod("/spendings", currentPeriod(), filters));
  }
  const limit = limitIn(params.limit);
  const language = await getLocale();
  const [list, total, filterNames] = await Promise.all([
    fetchSpendings(household.id, period, filters, limit),
    fetchSummary(household.id, period, filters),
    loadFilterNames(household.id, filters, language),
  ]);
  const { from, to } = rangeOf(period);
  const isSeveralYears = from.slice(0, 4) !== to.slice(0, 4);
  const t = await getTranslations("spendings");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-8 lg:max-w-7xl">
      <PeriodHeading page="/spendings" period={period} filters={filters} />
      {filterNames && (
        <FilterLine
          names={filterNames}
          hrefWithout={pathOfPeriod("/spendings", period)}
        />
      )}
      {"refusal" in total ? (
        <Refusal reason={total.refusal} />
      ) : "refusal" in list ? (
        <Refusal reason={list.refusal} />
      ) : (
        <>
          <PeriodTotal
            summary={total.summary}
            period={period}
            baseCurrency={household.baseCurrency}
          />
          {/* Both layouts are on the page and CSS chooses one, so that nothing jumps while loading. */}
          {byDay(list.spendings).map(([day, ofDay]) => (
            <section key={day} className="flex flex-col gap-2 lg:hidden">
              <h2 className="font-medium text-muted-foreground">
                {formatWeekday(day, language, isSeveralYears)}
              </h2>
              <ItemGroup className="gap-2">
                {ofDay.map((spending) => (
                  <SpendingItem
                    key={spending.id}
                    spending={spending}
                    baseCurrency={household.baseCurrency}
                  />
                ))}
              </ItemGroup>
            </section>
          ))}
          {list.spendings.length > 0 && (
            <div className="hidden lg:block">
              <SpendingTable
                spendings={list.spendings}
                baseCurrency={household.baseCurrency}
              />
            </div>
          )}
          {total.summary.count > limit && (
            // In the address, so that Back from an entry returns to the same list. Replaces the shorter list,
            // so that Back from here doesn't go through all of them.
            <Link
              href={`${pathOfPeriod("/spendings", period, filters)}&limit=${nextLimit(limit)}`}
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
function byDay(spendings: SpendingResponse[]): [string, SpendingResponse[]][] {
  return [...Map.groupBy(spendings, ({ spentOn }) => spentOn)];
}
