"use client";

import { ChevronDownIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  useLayoutEffect,
  useRef,
  type FocusEvent,
  type MouseEvent,
} from "react";
import type { ByMonthResponse, YearTotalResponse } from "@/api/generated";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { NO_CATEGORY, type Filters } from "@/spendings/filters";
import {
  formatMonth,
  formatPeriod,
  formatPlainAmount,
  formatShortMonth,
} from "@/spendings/format";
import { openYearIn, pathOfTable } from "@/spendings/open-year";
import { pathOfPeriod, type Period } from "@/spendings/period";
import { useChosenFilters } from "../chosen-filters";

type Props = {
  /** With at least one year. Its categories are in the order of the backend, largest first. */
  byMonth: ByMonthResponse;
  /** By the server's clock, so that the browser shows the same columns. */
  currentYear: number;
};

/**
 * One row per category and one column per year, with the months of the open year. Every sum comes from the
 * backend and leads to its spendings. Scrolls sideways if it doesn't fit, between the names and the totals.
 */
export function CategoryTable({ byMonth, currentYear }: Props) {
  const t = useTranslations();
  const language = useLocale();
  const { chosen, path, changePath } = useChosenFilters();
  // Can be a year without a column. It stays in the address, because other filters may show it.
  const openYear = openYearIn(path.split("?")[1] ?? "") ?? currentYear;
  const years = yearsToShow(byMonth.years, currentYear);
  const columns = years.flatMap((year) => [
    yearColumn(year),
    ...(year === openYear ? monthColumns(year) : []),
  ]);
  const allYears: Period = {
    unit: "custom",
    from: `${years[0]}-01-01`,
    to: `${years[years.length - 1]}-12-31`,
  };

  // After Back from the spendings of a sum, the same columns are in view as before. Only once, because the table
  // may be scrolled elsewhere before the page is left in another way.
  const scrollArea = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const { [SCROLLED]: scrolled, ...state } = window.history.state ?? {};
    const area = scrollArea.current?.querySelector(TABLE_CONTAINER);
    if (area && typeof scrolled === "number") {
      area.scrollLeft = scrolled;
      window.history.replaceState(state, "");
    }
  }, []);

  // The year just clicked and where it was. Closing another year on its left would otherwise move it out of view.
  const clicked = useRef<{ button: HTMLElement; left: number }>(null);
  useLayoutEffect(() => {
    if (clicked.current) {
      const { button, left } = clicked.current;
      clicked.current = null;
      const area = button.closest(TABLE_CONTAINER);
      if (area) {
        area.scrollLeft += leftOf(button) - left;
      }
    }
  }, [openYear]);

  function toggle(year: number, button: HTMLElement) {
    clicked.current = { button, left: leftOf(button) };
    changePath(pathOfTable(year === openYear ? "none" : year));
  }

  return (
    <div
      ref={scrollArea}
      className={SCROLL_AREA}
      onFocus={scrollIntoView}
      onClickCapture={rememberScroll}
    >
      {/* Only as wide as its content, so that the columns stay as close together with all years closed. */}
      <Table className="w-auto tabular-nums">
        <TableHeader>
          {/* Without the colour that rows get below the pointer or with something open, which the first cell couldn't have. */}
          <TableRow className="hover:bg-transparent has-aria-expanded:bg-transparent">
            <TableHead scope="col" className={STICKY}>
              {t("spendings.category")}
            </TableHead>
            {columns.map(({ unit, value }) =>
              unit === "year" ? (
                <TableHead key={value} scope="col" className="px-0 text-right">
                  <YearButton
                    year={value}
                    isOpen={Number(value) === openYear}
                    onClick={(button) => toggle(Number(value), button)}
                  />
                </TableHead>
              ) : (
                <TableHead
                  key={value}
                  scope="col"
                  className={cn("text-right", MONTH)}
                >
                  <span aria-hidden>{formatShortMonth(value, language)}</span>
                  <span className="sr-only">
                    {formatMonth(value, language)}
                  </span>
                </TableHead>
              ),
            )}
            <TableHead scope="col" className={cn("text-right", STICKY_TOTAL)}>
              {t("analysis.total")}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {byMonth.categories.map(({ category, amount, years: totals }) => (
            <Row
              key={category?.id ?? NO_CATEGORY}
              name={category?.name ?? t("spendings.noCategory")}
              columns={columns}
              totals={totals}
              allYears={allYears}
              total={amount}
              filters={{
                ...chosen,
                categories: [category?.id ?? NO_CATEGORY],
              }}
            />
          ))}
        </TableBody>
        <TableFooter className="bg-transparent">
          <Row
            name={t("analysis.total")}
            columns={columns}
            totals={byMonth.years}
            allYears={allYears}
            total={byMonth.total}
            filters={chosen}
          />
        </TableFooter>
      </Table>
    </div>
  );
}

/** The element of the shadcn/ui table that scrolls. */
const TABLE_CONTAINER = "[data-slot=table-container]";

/** Where the state of the page in the browser's history has how far the table was scrolled. */
const SCROLLED = "tableScrolled";

/**
 * A scroll bar that is easy to grab. When the keyboard moves to a sum, the padding, as wide as the
 * widest names and totals, keeps it from ending up below them.
 */
const SCROLL_AREA =
  "*:data-[slot=table-container]:scrollbar-thick *:data-[slot=table-container]:scroll-pl-36 sm:*:data-[slot=table-container]:scroll-pl-64 lg:*:data-[slot=table-container]:scroll-pr-32";

/** Stays in view while the years scroll below it, so it can't be transparent. */
const STICKY = "sticky left-0 z-10 bg-background";

/**
 * The same for the totals at the right, with a line before them. Not in a small window, where hardly any room
 * would be left. The line is a shadow, because borders of table cells scroll away.
 */
const STICKY_TOTAL =
  "bg-background lg:sticky lg:right-0 lg:z-10 lg:shadow-[inset_1px_0_0_var(--border)]";

/** Tells the months from the years. */
const MONTH = "font-normal text-muted-foreground";

type YearButtonProps = {
  year: string;
  isOpen: boolean;
  onClick: (button: HTMLElement) => void;
};

function YearButton({ year, isOpen, onClick }: YearButtonProps) {
  const Icon = isOpen ? ChevronDownIcon : ChevronRightIcon;

  return (
    <Button
      variant="ghost"
      aria-expanded={isOpen}
      onClick={(event) => onClick(event.currentTarget)}
      // Puts the year in line with the amounts below it.
      className="px-2"
    >
      <Icon data-icon="inline-start" />
      {year}
    </Button>
  );
}

type Column = { unit: "month" | "year"; value: string };

type RowProps = {
  name: string;
  columns: Column[];
  /** Only the years and months with spendings. */
  totals: YearTotalResponse[];
  allYears: Period;
  /** Of all years. */
  total: string;
  /** Of the lists its sums lead to. Also has a filter clicked just before, whose sums are still loading. */
  filters: Filters;
};

function Row({ name, columns, totals, allYears, total, filters }: RowProps) {
  // Years and months never look the same.
  const amounts = new Map(
    totals.flatMap(({ year, amount, months }): [string, string][] => [
      [String(year), amount],
      ...months.map(({ month, amount }): [string, string] => [month, amount]),
    ]),
  );

  return (
    // Without the colour below the pointer, which the name couldn't have.
    <TableRow className="hover:bg-transparent">
      <TableHead scope="row" className={`${STICKY} h-auto py-2`}>
        {/* Long names wrap, so that they leave room for the amounts. */}
        <div className="w-max max-w-32 wrap-break-word whitespace-normal sm:max-w-60">
          {name}
        </div>
      </TableHead>
      {columns.map((column) => {
        const amount = amounts.get(column.value);
        return (
          <TableCell
            key={column.value}
            className={cn("p-0", column.unit === "month" && MONTH)}
          >
            {/* A year or month without spendings stays empty, unlike a sum of 0. */}
            {amount !== undefined && (
              <Sum
                name={name}
                period={column}
                amount={amount}
                filters={filters}
              />
            )}
          </TableCell>
        );
      })}
      <TableCell className={cn("p-0 font-medium", STICKY_TOTAL)}>
        <Sum name={name} period={allYears} amount={total} filters={filters} />
      </TableCell>
    </TableRow>
  );
}

type SumProps = {
  /** Of the row. */
  name: string;
  period: Period;
  amount: string;
  filters: Filters;
};

/** Fills its cell, so that it is easy to hit. */
function Sum({ name, period, amount, filters }: SumProps) {
  const language = useLocale();
  const text = formatPlainAmount(amount, language);

  return (
    <Link
      href={pathOfPeriod("/spendings", period, filters)}
      // Most sums are never opened, so nothing is loaded ahead.
      prefetch={false}
      aria-label={`${name}, ${formatPeriod(period, language)}: ${text}`}
      // The ring is inside, because the table would cut it off.
      className="block p-2 text-right underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
    >
      {text}
    </Link>
  );
}

/**
 * When the keyboard moves to a sum below the names or the totals. By itself, the browser takes a sum for visible
 * there.
 */
function scrollIntoView({ target }: FocusEvent<HTMLElement>) {
  if (target.matches(":focus-visible")) {
    target.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}

/**
 * Before a click on a sum leaves the page. In the history, only Back finds it: a link to the table makes a new
 * entry, which starts at the left. Keeps the rest of the state, which belongs to Next.js.
 */
function rememberScroll(event: MouseEvent<HTMLElement>) {
  const { target } = event;
  // Those open another tab or window, or download, and this page stays.
  const staysHere =
    event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
  const area =
    !staysHere &&
    target instanceof Element &&
    target.closest("a") &&
    target.closest(TABLE_CONTAINER);
  if (area) {
    window.history.replaceState(
      { ...window.history.state, [SCROLLED]: area.scrollLeft },
      "",
    );
  }
}

/** In the window. */
function leftOf(element: HTMLElement): number {
  return element.getBoundingClientRect().left;
}

function yearColumn(year: number): Column {
  return { unit: "year", value: String(year) };
}

function monthColumns(year: number): Column[] {
  return Array.from({ length: 12 }, (_, index) => ({
    unit: "month",
    value: `${year}-${String(index + 1).padStart(2, "0")}`,
  }));
}

/** From the first year with spendings to the current one, or to a later one that has spendings, with those between. */
function yearsToShow(
  totals: YearTotalResponse[],
  currentYear: number,
): number[] {
  const withSpendings = totals.map(({ year }) => year);
  const first = Math.min(...withSpendings);
  const last = Math.max(...withSpendings, currentYear);
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}
