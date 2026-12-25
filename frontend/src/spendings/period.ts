import { addMonths, currentMonth, daysOf, isMonth } from "./month";

/** What the analysis adds up. The value is as in the address, such as "2026-12" or "2026". */
export type Period = { unit: "month" | "year"; value: string };

/** What an address may contain. Anyone can type anything there. */
export type PeriodParams = {
  month?: string | string[];
  year?: string | string[];
};

/** The backend accepts no spendings before 2000. */
const YEAR = /^20\d\d$/;

/** Undefined if the address has no valid period. */
export function periodIn({ month, year }: PeriodParams): Period | undefined {
  if (isMonth(month)) {
    return { unit: "month", value: month };
  }
  return typeof year === "string" && YEAR.test(year)
    ? { unit: "year", value: year }
    : undefined;
}

export function currentPeriod(): Period {
  return { unit: "month", value: currentMonth() };
}

/** The address of the analysis of a period. */
export function pathOfAnalysis({ unit, value }: Period): string {
  return `/analysis?${unit}=${value}`;
}

/** The first and last day of the period. */
export function rangeOf({ unit, value }: Period): { from: string; to: string } {
  return unit === "month"
    ? daysOf(value)
    : { from: `${value}-01-01`, to: `${value}-12-31` };
}

/** Undefined before 2000. */
export function previousPeriod(period: Period): Period | undefined {
  return move(period, -1);
}

/** Undefined if it starts later than tomorrow, because the backend accepts no spendings after that day. */
export function nextPeriod(period: Period): Period | undefined {
  const next = move(period, 1);
  return next && rangeOf(next).from <= tomorrow() ? next : undefined;
}

/** The year of a month. */
export function toYear({ value }: Period): Period {
  return { unit: "year", value: value.slice(0, 4) };
}

/** The current month in the current year, otherwise December. */
export function toMonth(period: Period): Period {
  if (period.unit === "month") {
    return period;
  }
  const current = currentMonth();
  return {
    unit: "month",
    value: current.startsWith(period.value) ? current : `${period.value}-12`,
  };
}

function move({ unit, value }: Period, count: number): Period | undefined {
  return periodIn(
    unit === "month"
      ? { month: addMonths(value, count) }
      : { year: String(Number(value) + count) },
  );
}

/** By the server's clock, like the current month. */
function tomorrow(): string {
  const now = new Date();
  const date = new Date(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + 1),
  );
  return date.toISOString().slice(0, 10);
}
