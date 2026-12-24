import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import type { SpendingResponse } from "@/api/generated";
import { buttonVariants } from "@/components/ui/button";
import { ItemGroup } from "@/components/ui/item";
import { requireSession } from "@/session/session";
import { formatMonth, formatWeekday } from "@/spendings/format";
import {
  addMonths,
  currentMonth,
  isMonth,
  type Month,
} from "@/spendings/month";
import { fetchSpendings } from "@/spendings/spendings";
import { SpendingItem } from "../spending-item";

type Props = {
  searchParams: Promise<{ month?: string | string[] }>;
};

/** The spendings of the month in the address. Without a valid one, it leads to the current month. */
export default async function SpendingsPage({ searchParams }: Props) {
  const { household } = await requireSession();
  const { month } = await searchParams;
  if (!isMonth(month)) {
    redirect(pathOf(currentMonth()));
  }
  const previous = addMonths(month, -1);
  const next = addMonths(month, 1);
  const [spendings, hasNext] = await Promise.all([
    fetchSpendings(month),
    // Later entries come from people whose clock is already in the next month.
    month < currentMonth() ||
      fetchSpendings(next).then((later) => later.length > 0),
  ]);
  const language = await getLocale();
  const t = await getTranslations("spendings");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-8">
      <div className="flex items-center justify-between gap-2">
        {isMonth(previous) ? (
          <Link
            href={pathOf(previous)}
            aria-label={t("previousMonth")}
            className={buttonVariants({ variant: "outline", size: "icon-lg" })}
          >
            <ChevronLeftIcon />
          </Link>
        ) : (
          // Keeps the month in the middle.
          <span className="size-9" />
        )}
        <h1 className="text-lg font-semibold">
          {formatMonth(month, language)}
        </h1>
        {hasNext ? (
          <Link
            href={pathOf(next)}
            aria-label={t("nextMonth")}
            className={buttonVariants({ variant: "outline", size: "icon-lg" })}
          >
            <ChevronRightIcon />
          </Link>
        ) : (
          <span className="size-9" />
        )}
      </div>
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

function pathOf(month: Month) {
  return `/spendings?month=${month}`;
}

/** Keeps the order of the backend. */
function byDay(spendings: SpendingResponse[]): [string, SpendingResponse[]][] {
  return [...Map.groupBy(spendings, ({ spentOn }) => spentOn)];
}
