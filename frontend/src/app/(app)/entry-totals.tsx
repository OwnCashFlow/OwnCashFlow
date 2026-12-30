import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { SummaryResponse } from "@/api/generated";
import type { Filters } from "@/entries/filters";
import { formatAmount } from "@/entries/format";
import type { Period } from "@/entries/period";
import { cn } from "@/lib/utils";

type Props = {
  summary: SummaryResponse;
  /** Those the summary is for. */
  filters: Filters;
  period: Period;
  baseCurrency: string;
  /** A button beside the number of entries. */
  action?: ReactNode;
};

/** The income, the spendings, their difference and the number of the entries, or that there are none. */
export function EntryTotals({
  summary,
  filters,
  period,
  baseCurrency,
  action,
}: Props) {
  const language = useLocale();
  const t = useTranslations("entries");

  const totals = totalsOf(summary, filters);
  const isEmpty = summary.count === 0;
  return (
    <div className="flex flex-col gap-1">
      {!isEmpty && (
        <dl className="flex flex-col gap-1 lg:flex-row lg:gap-12">
          {totals.map(([label, amount]) => (
            <div
              key={label}
              className={cn(
                "flex items-baseline justify-between gap-4 lg:flex-col lg:gap-0",
                // Not the last of income and spendings alone, which would look like their sum.
                (label === "difference" || totals.length === 1) &&
                  "font-semibold",
              )}
            >
              <dt>{t(label)}</dt>
              <dd className="min-w-0 text-right text-lg wrap-anywhere tabular-nums lg:text-2xl">
                {formatAmount(amount, baseCurrency, language)}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {/* At the same place with and without entries, so that an open dialog of the action stays when results arrive. */}
      <div className="flex items-center justify-between gap-4 lg:justify-start">
        <p className="text-muted-foreground">
          {isEmpty
            ? t(`none.${filters.search ? "search" : period.unit}`)
            : t("count", { count: summary.count })}
        </p>
        {action}
      </div>
    </div>
  );
}

/**
 * With a kind or a category chosen or during a search, only the totals of what the page shows. A difference between
 * all income and some spendings would mislead.
 */
function totalsOf(
  { income, spendings, difference }: SummaryResponse,
  { kind, categories, search }: Filters,
): ["income" | "spendings" | "difference", string][] {
  if (!kind && categories.length === 0 && !search) {
    return [
      ["income", income.total],
      ["spendings", spendings.total],
      ["difference", difference],
    ];
  }
  const totals: ["income" | "spendings", string][] = [];
  // Entries without a category and the results of a search can be of both kinds.
  if (income.count > 0) {
    totals.push(["income", income.total]);
  }
  if (spendings.count > 0) {
    totals.push(["spendings", spendings.total]);
  }
  return totals;
}
