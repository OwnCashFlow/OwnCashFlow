import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import type { ActionResponse } from "@/api/generated";
import { ItemGroup } from "@/components/ui/item";
import { dayOf, formatWeekday } from "@/entries/format";
import { limitIn, nextLimit } from "@/entries/limit";
import { fetchMembers } from "@/household/members";
import { currentTimeZone } from "@/i18n/time-zone";
import { TimeZoneCheck } from "@/i18n/time-zone-check";
import { logFiltersIn, type LogFilterParams } from "@/log/filters";
import { fetchLog } from "@/log/log";
import { canSeeLog, requireSession } from "@/session/session";
import { memberChoices } from "../member-choices";
import { Refusal } from "../refusal";
import { ActionItem } from "./action-item";
import { ActionTable } from "./action-table";
import {
  ChosenLogFiltersProvider,
  ClearLogFilters,
  LogFilterLine,
  ShowMoreActions,
} from "./chosen-log-filters";
import { LogFilterDialog } from "./log-filter-dialog";
import { logFilterNames } from "./log-filter-names";
import { LogFilterPanel } from "./log-filter-panel";

type Props = {
  searchParams: Promise<LogFilterParams & { limit?: string | string[] }>;
};

/** Who did what in the household, newest first, as far as it matches the filters in the address. Only for the owner, while the log is on. */
export default async function LogPage({ searchParams }: Props) {
  const { household } = await requireSession();
  // The backend refuses too. This spares people an error page.
  if (!canSeeLog(household)) {
    notFound();
  }
  const params = await searchParams;
  const filters = logFiltersIn(params);
  const limit = limitIn(params.limit);
  const language = await getLocale();
  const timeZone = await currentTimeZone();
  const [log, members] = await Promise.all([
    fetchLog(household.id, filters, timeZone, limit),
    fetchMembers(household.id, language),
  ]);
  const offered = memberChoices(members);
  const names = await logFilterNames(filters, offered);
  // The panel of a PC shows all filters but unknown members, which only an address typed by hand can have.
  const allOffered = filters.members.every((id) =>
    offered.some((member) => member.id === id),
  );
  const t = await getTranslations("log");
  const shared = { baseCurrency: household.baseCurrency, timeZone };

  return (
    <ChosenLogFiltersProvider filters={filters}>
      <TimeZoneCheck used={timeZone} />
      {/* CSS chooses between the panel and the dialog, so that nothing jumps while loading. */}
      <main className="mx-auto flex w-full max-w-2xl gap-8 px-4 sm:px-8 lg:max-w-7xl">
        <LogFilterPanel members={offered} />
        <div className="flex min-w-0 flex-1 flex-col gap-6 py-4 sm:py-8">
          <h1 className="text-3xl font-semibold tracking-tight">
            {t("title")}
          </h1>
          <LogFilterDialog members={offered} />
          {names && (
            <div className={allOffered ? "lg:hidden" : undefined}>
              <LogFilterLine names={names} />
            </div>
          )}
          {"refusal" in log ? (
            <Refusal reason={log.refusal} />
          ) : log.actions.length === 0 ? (
            <>
              <p className="text-muted-foreground">
                {t(names ? "noMatches" : "empty")}
              </p>
              {names && <ClearLogFilters />}
            </>
          ) : (
            <>
              {/* Both layouts are on the page and CSS chooses one, so that nothing jumps while loading. */}
              {byDay(log.actions, timeZone).map(([day, ofDay]) => (
                <section key={day} className="flex flex-col gap-2 lg:hidden">
                  <h2 className="font-medium text-muted-foreground">
                    {formatWeekday(day, language, true)}
                  </h2>
                  <ItemGroup className="gap-2">
                    {ofDay.map((action) => (
                      <ActionItem key={action.id} action={action} {...shared} />
                    ))}
                  </ItemGroup>
                </section>
              ))}
              <div className="hidden lg:block">
                <ActionTable actions={log.actions} {...shared} />
              </div>
              {log.hasMore && <ShowMoreActions limit={nextLimit(limit)} />}
            </>
          )}
        </div>
      </main>
    </ChosenLogFiltersProvider>
  );
}

/** Keeps the order of the backend. */
function byDay(
  actions: ActionResponse[],
  timeZone: string,
): [string, ActionResponse[]][] {
  return [
    ...Map.groupBy(actions, ({ happenedAt }) => dayOf(happenedAt, timeZone)),
  ];
}
