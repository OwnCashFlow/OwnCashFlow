import type { SummaryData } from "@/api/generated";
import { filterEntries, type Filters } from "./filters";
import { addMonths, currentMonth, daysOf, isMonth, monthOf } from "./month";

/** What the analysis and the list of spendings show. The values are as in the address, such as "2026-12", "2026" or "2026-12-20". */
export type Period =
  | { unit: "month" | "year"; value: string }
  | CustomPeriod;

/** Both days are real ones, but the backend may still refuse the range. */
export type CustomPeriod = { unit: "custom"; from: string; to: string };

/** What one column of the totals over time stands for. */
export type Interval = SummaryData["query"]["interval"];

/** What an address may contain. Anyone can type anything there. */
export type PeriodParams = {
  month?: string | string[];
  year?: string | string[];
  from?: string | string[];
  to?: string | string[];
};

/** The backend accepts no spendings before 2000. */
const YEAR = /^20\d\d$/;

/** Undefined if the address has no valid period. */
export function periodIn({
  month,
  year,
  from,
  to,
}: PeriodParams): Period | undefined {
  if (isMonth(month)) {
    return { unit: "month", value: month };
  }
  if (typeof year === "string" && YEAR.test(year)) {
    return { unit: "year", value: year };
  }
  return isDate(from) && isDate(to) ? { unit: "custom", from, to } : undefined;
}

export function currentPeriod(): Period {
  return { unit: "month", value: currentMonth() };
}

/** The pages that read a period from their address. */
export type PeriodPage = "/analysis" | "/spendings";

/** The address of a page for a period, with all spendings or only those that match the filters. */
export function pathOfPeriod(
  page: PeriodPage,
  period: Period,
  filters: Filters = { categories: [], members: [] },
): string {
  const params = new URLSearchParams([
    ...(period.unit === "custom"
      ? [
          ["from", period.from],
          ["to", period.to],
        ]
      : [[period.unit, period.value]]),
    ...filterEntries(filters),
  ]);
  return `${page}?${params}`;
}

/** The first and last day of the period. */
export function rangeOf(period: Period): { from: string; to: string } {
  if (period.unit === "custom") {
    return { from: period.from, to: period.to };
  }
  const { unit, value } = period;
  return unit === "month"
    ? daysOf(value)
    : { from: `${value}-01-01`, to: `${value}-12-31` };
}

const MAX_DAYS = 62;
const MAX_YEARS_OF_MONTHS = 3;

/** Days up to 62 days, months up to three years, otherwise years, so that the columns fit on a phone. */
export function intervalOf(period: Period): Interval {
  const { from, to } = rangeOf(period);
  if (to < addDays(from, MAX_DAYS)) {
    return "DAY";
  }
  const [year, ...monthAndDay] = from.split("-");
  const end = [Number(year) + MAX_YEARS_OF_MONTHS, ...monthAndDay].join("-");
  return to < end ? "MONTH" : "YEAR";
}

/** Undefined before 2000, and for a custom range. */
export function previousPeriod(period: Period): Period | undefined {
  return move(period, -1);
}

/**
 * Undefined if it starts later than tomorrow, because the backend accepts no spendings after that day.
 * Also undefined for a custom range.
 */
export function nextPeriod(period: Period): Period | undefined {
  const next = move(period, 1);
  return next && rangeOf(next).from <= tomorrow() ? next : undefined;
}

/** The year of the last day, or the current one if the backend accepts no spendings in that year. */
export function toYear(period: Period): Period {
  return (
    periodIn({ year: rangeOf(period).to.slice(0, 4) }) ?? {
      unit: "year",
      value: currentMonth().slice(0, 4),
    }
  );
}

/** The current month in the current year, otherwise the month of the last day if the backend accepts it. */
export function toMonth(period: Period): Period {
  const current = currentPeriod();
  if (period.unit === "year" && currentMonth().startsWith(period.value)) {
    return current;
  }
  return periodIn({ month: monthOf(rangeOf(period).to) }) ?? current;
}

/** The same days as a range that people can change. */
export function toCustom(period: Period): CustomPeriod {
  return { unit: "custom", ...rangeOf(period) };
}

function move(period: Period, count: number): Period | undefined {
  if (period.unit === "custom") {
    return undefined;
  }
  const { unit, value } = period;
  return periodIn(
    unit === "month"
      ? { month: addMonths(value, count) }
      : { year: String(Number(value) + count) },
  );
}

/** A day that exists, in any year of four digits. */
function isDate(text: unknown): text is string {
  if (typeof text !== "string" || !/^\d{4}-\d\d-\d\d$/.test(text)) {
    return false;
  }
  const date = new Date(text);
  // 30 February becomes a day in March.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

/** By the server's clock, like the current month. */
function tomorrow(): string {
  const now = new Date();
  const date = new Date(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + 1),
  );
  return date.toISOString().slice(0, 10);
}

function addDays(day: string, count: number): string {
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}
