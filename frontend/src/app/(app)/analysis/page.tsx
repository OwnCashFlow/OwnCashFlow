import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { requireSession } from "@/session/session";
import { formatAmount, formatMonth } from "@/spendings/format";
import {
  currentPeriod,
  intervalOf,
  nextPeriod,
  pathOfAnalysis,
  periodIn,
  previousPeriod,
  toCustom,
  toMonth,
  toYear,
  type Period,
  type PeriodParams,
} from "@/spendings/period";
import { fetchSummary } from "@/spendings/spendings";
import { PeriodHeading } from "../period-heading";
import { CategoryTotals } from "./category-totals";
import { OverTime } from "./over-time";
import { RangeForm } from "./range-form";

type Props = {
  searchParams: Promise<PeriodParams>;
};

/** Where the money of the period in the address went. Without a valid one, it leads to the current month. */
export default async function AnalysisPage({ searchParams }: Props) {
  const { household } = await requireSession();
  const period = periodIn(await searchParams);
  if (!period) {
    redirect(pathOfAnalysis(currentPeriod()));
  }
  const result = await fetchSummary(household.id, period);
  const language = await getLocale();
  const t = await getTranslations("analysis");
  const tSpendings = await getTranslations("spendings");
  const tMenu = await getTranslations("menu");
  const isMonth = period.unit === "month";
  const none = {
    month: tSpendings("noneInMonth"),
    year: t("noneInYear"),
    custom: t("noneInRange"),
  }[period.unit];
  const target = (to: Period | undefined, label: string) =>
    to && { href: pathOfAnalysis(to), label };

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-8">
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
            render={<Link href={pathOfAnalysis(choice)} />}
          >
            {t(choice.unit)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {period.unit === "custom" ? (
        <>
          {/* The fields already show the period, so only screen readers need a heading. */}
          <h1 className="sr-only">{tMenu("analysis")}</h1>
          <RangeForm period={period} />
        </>
      ) : (
        <PeriodHeading
          title={isMonth ? formatMonth(period.value, language) : period.value}
          previous={target(
            previousPeriod(period),
            isMonth ? tSpendings("previousMonth") : t("previousYear"),
          )}
          next={target(
            nextPeriod(period),
            isMonth ? tSpendings("nextMonth") : t("nextYear"),
          )}
        />
      )}
      {"refusal" in result ? (
        <Alert variant="destructive" lang="en">
          <AlertDescription>{result.refusal}</AlertDescription>
        </Alert>
      ) : result.summary.count === 0 ? (
        <p className="text-muted-foreground">{none}</p>
      ) : (
        <>
          <div>
            <p className="text-3xl font-semibold wrap-anywhere tabular-nums">
              {formatAmount(
                result.summary.total,
                household.baseCurrency,
                language,
              )}
            </p>
            <p className="text-muted-foreground">
              {t("count", { count: result.summary.count })}
            </p>
          </div>
          <CategoryTotals
            totals={result.summary.byCategory}
            baseCurrency={household.baseCurrency}
          />
          <OverTime
            totals={result.summary.overTime}
            interval={intervalOf(period)}
            baseCurrency={household.baseCurrency}
          />
        </>
      )}
    </main>
  );
}
