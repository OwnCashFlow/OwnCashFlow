import { useLocale, useTranslations } from "next-intl";
import type { ByMonthResponse, YearTotalResponse } from "@/api/generated";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { NO_CATEGORY } from "@/spendings/filters";
import { formatPlainAmount } from "@/spendings/format";
import { currentMonth } from "@/spendings/month";

type Props = {
  /** With at least one year. Its categories are in the order of the backend, largest first. */
  byMonth: ByMonthResponse;
};

/** One row per category and one column per year. All sums come from the backend. Scrolls sideways if it doesn't fit. */
export function CategoryTable({ byMonth }: Props) {
  const t = useTranslations();
  const years = yearsToShow(byMonth.years);

  return (
    <Table className="tabular-nums">
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead scope="col" className={STICKY}>
            {t("spendings.category")}
          </TableHead>
          {years.map((year) => (
            <TableHead key={year} scope="col" className="text-right">
              {year}
            </TableHead>
          ))}
          <TableHead scope="col" className="text-right">
            {t("analysis.total")}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {byMonth.categories.map(({ category, amount, years: totals }) => (
          <Row
            key={category?.id ?? NO_CATEGORY}
            name={category?.name ?? t("spendings.noCategory")}
            years={years}
            totals={totals}
            total={amount}
          />
        ))}
      </TableBody>
      <TableFooter className="bg-transparent">
        <Row
          name={t("analysis.total")}
          years={years}
          totals={byMonth.years}
          total={byMonth.total}
        />
      </TableFooter>
    </Table>
  );
}

/** Stays in view while the years scroll below it, so it can't be transparent. */
const STICKY = "sticky left-0 z-10 bg-background";

type RowProps = {
  name: string;
  /** The columns. */
  years: number[];
  /** Only the years with spendings. */
  totals: YearTotalResponse[];
  /** Of all years. */
  total: string;
};

function Row({ name, years, totals, total }: RowProps) {
  const language = useLocale();
  const amounts = new Map(totals.map(({ year, amount }) => [year, amount]));

  return (
    // Without the colour below the pointer, which the name couldn't have.
    <TableRow className="hover:bg-transparent">
      <TableHead scope="row" className={`${STICKY} h-auto py-2`}>
        {/* Long names wrap, so that they leave room for the amounts. */}
        <div className="w-max max-w-32 wrap-break-word whitespace-normal sm:max-w-60">
          {name}
        </div>
      </TableHead>
      {years.map((year) => {
        const amount = amounts.get(year);
        return (
          <TableCell key={year} className="text-right">
            {/* A year without spendings stays empty, unlike a sum of 0. */}
            {amount !== undefined && formatPlainAmount(amount, language)}
          </TableCell>
        );
      })}
      <TableCell className="text-right font-medium">
        {formatPlainAmount(total, language)}
      </TableCell>
    </TableRow>
  );
}

/** From the first year with spendings to the current one, or to a later one that has spendings, with those between. */
function yearsToShow(totals: YearTotalResponse[]): number[] {
  const withSpendings = totals.map(({ year }) => year);
  const first = Math.min(...withSpendings);
  const last = Math.max(...withSpendings, Number(currentMonth().slice(0, 4)));
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}
