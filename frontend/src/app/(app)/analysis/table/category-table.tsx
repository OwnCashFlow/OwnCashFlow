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
import { NO_CATEGORY, type Filters } from "@/entries/filters";
import {
  formatMonth,
  formatPeriod,
  formatPlainAmount,
  formatShortMonth,
} from "@/entries/format";
import { openYearIn, pathOfTable } from "@/entries/open-year";
import { pathOfPeriod, type Period } from "@/entries/period";
import { cn } from "@/lib/utils";
import { useChosenFilters } from "../../chosen-filters";

type Props = {
  /** With at least one year. The categories are in the order of the backend, largest first. */
  sums: ByMonthResponse;
  /** Not with chosen categories: a difference between all income and some spendings would mislead. */
  withDifference: boolean;
  /** By the server's clock, so that the browser shows the same columns. */
  currentYear: number;
};

/**
 * The income and the spendings, each with one row per category and a total, and then their difference. One column
 * per year, with the months of the open year. Every sum comes from the backend and leads to its entries. Scrolls
 * sideways if it doesn't fit, between the names and the totals.
 */
export function CategoryTable({ sums, withDifference, currentYear }: Props) {
  const t = useTranslations();
  const language = useLocale();
  const { chosen, path, changePath } = useChosenFilters();
  // Can be a year without a column. It stays in the address, because other filters may show it.
  const openYear = openYearIn(path.split("?")[1] ?? "") ?? currentYear;
  const { income, spendings, difference } = sums;
  const blocks = [
    { kind: "INCOME", name: t("entries.income"), totals: income } as const,
    { kind: "SPENDING", name: t("entries.spendings"), totals: spendings } as const,
  ].filter(({ totals }) => totals.categories.length > 0);
  // The difference has every year with entries of either kind.
  const years = yearsToShow(difference.years, currentYear);
  const columns = years.flatMap((year) => [
    yearColumn(year),
    ...(year === openYear ? monthColumns(year) : []),
  ]);
  const allYears: Period = {
    unit: "custom",
    from: `${years[0]}-01-01`,
    to: `${years[years.length - 1]}-12-31`,
  };

  // After Back from the entries of a sum, the same columns are in view as before. Only once, because the table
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
              {t("entries.category")}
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
        {blocks.map(({ kind, name, totals }) => (
          <TableBody key={kind} className="border-t">
            <TableRow className="hover:bg-transparent">
              <TableHead scope="rowgroup" colSpan={columns.length + 2}>
                {/* Stays in view like the names below it, which a cell as wide as the table can't. */}
                <span className="sticky left-2">{name}</span>
              </TableHead>
            </TableRow>
            {totals.categories.map(({ category, amount, years }) => (
              <Row
                key={category?.id ?? NO_CATEGORY}
                block={name}
                name={category?.name ?? t("entries.noCategory")}
                columns={columns}
                totals={years}
                allYears={allYears}
                total={amount}
                filters={{
                  ...chosen,
                  kind,
                  categories: [category?.id ?? NO_CATEGORY],
                }}
              />
            ))}
            <Row
              block={name}
              name={t("analysis.total")}
              columns={columns}
              totals={totals.years}
              allYears={allYears}
              total={totals.total}
              filters={{ ...chosen, kind }}
              isTotal
            />
          </TableBody>
        ))}
        {withDifference && blocks.length === 2 && (
          <TableFooter className="bg-transparent">
            <Row
              name={t("entries.difference")}
              columns={columns}
              totals={difference.years}
              allYears={allYears}
              total={difference.total}
              filters={chosen}
              isTotal
            />
          </TableFooter>
        )}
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
  "*:data-[slot=table-container]:scrollbar-thick *:data-[slot=table-container]:scroll-pl-40 sm:*:data-[slot=table-container]:scroll-pl-68 lg:*:data-[slot=table-container]:scroll-pr-32";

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
  /** The name of the block it belongs to, if any. */
  block?: string;
  name: string;
  columns: Column[];
  /** Only the years and months with entries. */
  totals: YearTotalResponse[];
  allYears: Period;
  /** Of all years. */
  total: string;
  /** Of the lists its sums lead to. Also has a filter clicked just before, whose sums are still loading. */
  filters: Filters;
  /** Of a block, or the difference. */
  isTotal?: boolean;
};

function Row({
  block,
  name,
  columns,
  totals,
  allYears,
  total,
  filters,
  isTotal = false,
}: RowProps) {
  const fullName = block ? `${block}, ${name}` : name;
  // Years and months never look the same.
  const amounts = new Map(
    totals.flatMap(({ year, amount, months }): [string, string][] => [
      [String(year), amount],
      ...months.map(({ month, amount }): [string, string] => [month, amount]),
    ]),
  );

  return (
    // Without the colour below the pointer, which the name couldn't have.
    <TableRow className={cn("hover:bg-transparent", isTotal && "font-medium")}>
      <TableHead
        scope="row"
        className={cn(
          STICKY,
          "h-auto py-2",
          block && "pl-6",
          !isTotal && "font-normal",
        )}
      >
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
            {/* A year or month without entries stays empty, unlike a sum of 0. */}
            {amount !== undefined && (
              <Sum
                name={fullName}
                period={column}
                amount={amount}
                filters={filters}
              />
            )}
          </TableCell>
        );
      })}
      <TableCell className={cn("p-0 font-medium", STICKY_TOTAL)}>
        <Sum
          name={fullName}
          period={allYears}
          amount={total}
          filters={filters}
        />
      </TableCell>
    </TableRow>
  );
}

type SumProps = {
  /** Of the row, after the one of its block. */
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
      href={pathOfPeriod("/entries", period, filters)}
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

/** From the first year with entries to the current one, or to a later one that has entries, with those between. */
function yearsToShow(
  totals: YearTotalResponse[],
  currentYear: number,
): number[] {
  const withEntries = totals.map(({ year }) => year);
  const first = Math.min(...withEntries);
  const last = Math.max(...withEntries, currentYear);
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}
