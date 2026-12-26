/** The backend accepts no spendings before 2000. */
const YEAR = /^20\d\d$/;

/** In place of the year when all are closed, because without any value the current year is open. */
const NONE = "none";

export type OpenYear = number | typeof NONE;

/**
 * The year whose months the table shows, from the part of its address after the question mark. Undefined if it
 * doesn't say. Anyone can type anything there: invalid values are left out, and the first year counts.
 */
export function openYearIn(query: string): OpenYear | undefined {
  const values = new URLSearchParams(query).getAll("open");
  const year = values.find((value) => YEAR.test(value));
  if (year) {
    return Number(year);
  }
  return values.includes(NONE) ? NONE : undefined;
}

/** The address of the table with this year open. The filters can be added to it. */
export function pathOfTable(openYear?: OpenYear): string {
  return openYear ? `/analysis/table?open=${openYear}` : "/analysis/table";
}
