/** The backend accepts no spendings before 2000. */
const YEAR = /^20\d\d$/;

/** In place of the years when all are closed, because without any value the current year is open. */
const NONE = "none";

/**
 * The years whose months the table shows, from the part of its address after the question mark. Undefined if it
 * doesn't say. Anyone can type anything there, so invalid values are left out.
 */
export function openYearsIn(query: string): number[] | undefined {
  const values = new URLSearchParams(query).getAll("open");
  const years = values.filter((value) => YEAR.test(value)).map(Number);
  return years.length > 0 || values.includes(NONE) ? years : undefined;
}

/** The address of the table with these years open, each once and in order. The filters can be added to it. */
export function pathOfTable(openYears?: number[]): string {
  if (!openYears) {
    return "/analysis/table";
  }
  const values = [...new Set(openYears)].sort((a, b) => a - b).map(String);
  const params = new URLSearchParams(
    (values.length > 0 ? values : [NONE]).map((value) => ["open", value]),
  );
  return `/analysis/table?${params}`;
}
