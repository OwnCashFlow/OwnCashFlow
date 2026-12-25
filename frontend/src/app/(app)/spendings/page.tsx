import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import type { SpendingResponse } from "@/api/generated";
import { ItemGroup } from "@/components/ui/item";
import { requireSession } from "@/session/session";
import { formatMonth, formatWeekday } from "@/spendings/format";
import {
  addMonths,
  currentMonth,
  isMonth,
  pathOfMonth,
} from "@/spendings/month";
import { fetchSpendings } from "@/spendings/spendings";
import { PeriodHeading } from "../period-heading";
import { SpendingItem } from "../spending-item";

type Props = {
  searchParams: Promise<{ month?: string | string[] }>;
};

/** The spendings of the month in the address. Without a valid one, it leads to the current month. */
export default async function SpendingsPage({ searchParams }: Props) {
  const { household } = await requireSession();
  const { month } = await searchParams;
  if (!isMonth(month)) {
    redirect(pathOfMonth(currentMonth()));
  }
  const previous = addMonths(month, -1);
  const next = addMonths(month, 1);
  const [spendings, hasNext] = await Promise.all([
    fetchSpendings(household.id, month),
    // Later entries come from people whose clock is already in the next month.
    month < currentMonth() ||
      (isMonth(next) &&
        fetchSpendings(household.id, next).then((later) => later.length > 0)),
  ]);
  const language = await getLocale();
  const t = await getTranslations("spendings");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-8">
      <PeriodHeading
        title={formatMonth(month, language)}
        previous={
          isMonth(previous)
            ? { href: pathOfMonth(previous), label: t("previousMonth") }
            : undefined
        }
        next={
          hasNext
            ? { href: pathOfMonth(next), label: t("nextMonth") }
            : undefined
        }
      />
      {spendings.length === 0 && (
        <p className="text-muted-foreground">{t("noneInMonth")}</p>
      )}
      {byDay(spendings).map(([day, ofDay]) => (
        <section key={day} className="flex flex-col gap-2">
          <h2 className="font-medium text-muted-foreground">
            {formatWeekday(day, language)}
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
    </main>
  );
}

/** Keeps the order of the backend. */
function byDay(spendings: SpendingResponse[]): [string, SpendingResponse[]][] {
  return [...Map.groupBy(spendings, ({ spentOn }) => spentOn)];
}
