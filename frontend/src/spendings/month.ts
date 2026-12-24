/** A month as in the address, such as "2026-12". */
export type Month = string;

/** The backend accepts no spendings before 2000. */
const MONTH = /^20\d\d-(0[1-9]|1[0-2])$/;

export function isMonth(text: unknown): text is Month {
  return typeof text === "string" && MONTH.test(text);
}

/** By the server's clock, so around midnight it may differ from the phone's. */
export function currentMonth(): Month {
  const now = new Date();
  return toMonth(now.getFullYear(), now.getMonth());
}

/** Turns "2026-12-20" into "2026-12". */
export function monthOf(date: string): Month {
  return date.slice(0, 7);
}

/** The address of the list of a month. */
export function pathOfMonth(month: Month): string {
  return `/spendings?month=${month}`;
}

/** Another month, a number of months later, or earlier if the number is negative. */
export function addMonths(month: Month, count: number): Month {
  const [year, number] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, number - 1 + count));
  return toMonth(date.getUTCFullYear(), date.getUTCMonth());
}

/** The first and last day of the month. */
export function daysOf(month: Month): { from: string; to: string } {
  const [year, number] = month.split("-").map(Number);
  // Day 0 is the last one of the month before.
  const lastDay = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${lastDay}` };
}

/** Counts from 0, like Date. */
function toMonth(year: number, monthIndex: number): Month {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
}
