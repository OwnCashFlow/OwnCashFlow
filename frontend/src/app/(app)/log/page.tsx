import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ItemGroup } from "@/components/ui/item";
import { dayOf, formatWeekday } from "@/entries/format";
import { limitIn, nextLimit } from "@/entries/limit";
import { currentTimeZone } from "@/i18n/time-zone";
import { TimeZoneCheck } from "@/i18n/time-zone-check";
import { fetchLog } from "@/log/log";
import { requireSession } from "@/session/session";
import { ShowMoreLink } from "../show-more-link";
import { ActionItem } from "./action-item";
import { ActionTable } from "./action-table";

type Props = {
  searchParams: Promise<{ limit?: string | string[] }>;
};

/** Who did what in the household, newest first. Only for the owner. */
export default async function LogPage({ searchParams }: Props) {
  const { household } = await requireSession();
  // The backend refuses members too. This spares them an error page.
  if (household.role !== "OWNER") {
    notFound();
  }
  const limit = limitIn((await searchParams).limit);
  const { actions, hasMore } = await fetchLog(household.id, limit);
  const language = await getLocale();
  const timeZone = await currentTimeZone();
  const t = await getTranslations("log");
  const shared = { baseCurrency: household.baseCurrency, timeZone };
  // Keeps the order of the backend.
  const byDay = Map.groupBy(actions, ({ happenedAt }) =>
    dayOf(happenedAt, timeZone),
  );

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-8 lg:max-w-7xl">
      <TimeZoneCheck used={timeZone} />
      <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
      {actions.length === 0 && (
        <p className="text-muted-foreground">{t("empty")}</p>
      )}
      {/* Both layouts are on the page and CSS chooses one, so that nothing jumps while loading. */}
      {[...byDay].map(([day, ofDay]) => (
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
      {actions.length > 0 && (
        <div className="hidden lg:block">
          <ActionTable actions={actions} {...shared} />
        </div>
      )}
      {hasMore && <ShowMoreLink href={`/log?limit=${nextLimit(limit)}`} />}
    </main>
  );
}
