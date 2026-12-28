import { useLocale, useTranslations } from "next-intl";
import type { PeriodTotalResponse } from "@/api/generated";
import { columnHeights } from "@/entries/column-heights";
import {
  formatAmount,
  formatColumn,
  formatMonth,
  formatWeekday,
} from "@/entries/format";
import { monthOf } from "@/entries/month";
import { intervalOf, rangeOf, type Period } from "@/entries/period";
import { OverTimeChart } from "./over-time-chart";

type Props = {
  /** In the order of time, also those without entries. */
  totals: PeriodTotalResponse[];
  period: Period;
  baseCurrency: string;
};

/** When the money was spent or received: a chart to look at, and the same as a table for screen readers. */
export function OverTime({ totals, period, baseCurrency }: Props) {
  const language = useLocale();
  const t = useTranslations("analysis");
  const interval = intervalOf(period);
  const { heights, highest } = columnHeights(totals.map(({ amount }) => amount));
  // Formatted here, so that the browser gets texts and never has to read an amount.
  const columns = totals.map(({ start, amount }, index) => ({
    start,
    date: {
      DAY: formatWeekday(start, language),
      MONTH: formatMonth(monthOf(start), language),
      YEAR: start.slice(0, 4),
    }[interval],
    shortDate: formatColumn(start, interval, rangeOf(period), language),
    amount: formatAmount(amount, baseCurrency, language),
    height: heights[index],
  }));

  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-medium text-muted-foreground">{t("overTime")}</h2>
      <OverTimeChart
        columns={columns}
        highest={highest === undefined ? undefined : columns[highest]}
      />
      {/* On the element around it, because a table grows with its content. */}
      <div className="sr-only">
        <table>
          <caption>{t("overTime")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("date")}</th>
              <th scope="col">{t("amount")}</th>
            </tr>
          </thead>
          <tbody>
            {columns.map(({ start, date, amount }) => (
              <tr key={start}>
                <th scope="row">{date}</th>
                <td>{amount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
