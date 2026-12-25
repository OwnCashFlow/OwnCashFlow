import { useLocale, useTranslations } from "next-intl";
import type { PeriodTotalResponse } from "@/api/generated";
import type { Language } from "@/i18n/language";
import { columnHeights } from "@/spendings/column-heights";
import {
  formatAmount,
  formatDay,
  formatMonth,
  formatShortMonth,
  formatWeekday,
} from "@/spendings/format";
import { monthOf } from "@/spendings/month";
import type { Interval } from "@/spendings/period";
import { OverTimeChart } from "./over-time-chart";

type Props = {
  /** In the order of time, also those with nothing spent. */
  totals: PeriodTotalResponse[];
  interval: Interval;
  baseCurrency: string;
};

/** When the money was spent: a chart to look at, and the same as a table for screen readers. */
export function OverTime({ totals, interval, baseCurrency }: Props) {
  const language = useLocale();
  const t = useTranslations("analysis");
  const heights = columnHeights(totals.map(({ amount }) => amount));
  // Formatted here, so that the browser gets texts and never has to read an amount.
  const columns = totals.map(({ start, amount }, index) => ({
    start,
    ...DATE_FORMATS[interval](start, language),
    amount: formatAmount(amount, baseCurrency, language),
    height: heights[index],
  }));

  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-medium text-muted-foreground">{t("overTime")}</h2>
      <OverTimeChart columns={columns} />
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

/** The whole date for reading, and a short one for the axis. */
const DATE_FORMATS: Record<
  Interval,
  (start: string, language: Language) => { date: string; shortDate: string }
> = {
  DAY: (start, language) => ({
    date: formatWeekday(start, language),
    shortDate: formatDay(start, language),
  }),
  MONTH: (start, language) => ({
    date: formatMonth(monthOf(start), language),
    shortDate: formatShortMonth(monthOf(start), language),
  }),
  YEAR: (start) => ({ date: start.slice(0, 4), shortDate: start.slice(0, 4) }),
};
