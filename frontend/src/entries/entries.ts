import { backendOptions } from "@/api/backend";
import {
  exchangeRates,
  recentEntries,
  entry,
  entries,
  entriesByMonth,
  exportEntries,
  summary,
  type ByMonthResponse,
  type ExchangeRateResponse,
  type EntryResponse,
  type SummaryResponse,
} from "@/api/generated";
import { sessionHeaders } from "@/session/session";
import { filterQuery, isId, type Filters } from "./filters";
import { rangeOf, type Interval, type Period } from "./period";

/** Runs on the server only. The last ones the household entered, newest first, whatever their date. */
export async function fetchRecentEntries(
  householdId: string,
): Promise<EntryResponse[]> {
  const { data, error } = await recentEntries({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId },
  });
  if (!data) {
    throw new Error("Reading the entries from the backend failed.", {
      cause: error,
    });
  }
  return data;
}

/** A search covers all dates, so the period doesn't count for it. */
function entryQuery(period: Period, filters: Filters) {
  return {
    ...(filters.search ? { note: filters.search } : rangeOf(period)),
    ...filterQuery(filters),
  };
}

/** The matching entries of a period, or of all dates during a search, of all types, newest first, or why the backend refuses the range or the search. Runs on the server only. */
export async function fetchEntries(
  householdId: string,
  period: Period,
  filters: Filters,
  limit: number,
): Promise<{ entries: EntryResponse[] } | { refusal: string }> {
  const { data, error, response } = await entries({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId },
    query: { ...entryQuery(period, filters), limit },
  });
  // The backend knows the rules for ranges, and its reason is written for people.
  if (response?.status === 400 && error?.detail) {
    return { refusal: error.detail };
  }
  if (!data) {
    throw new Error("Reading the entries from the backend failed.", {
      cause: error,
    });
  }
  return { entries: data };
}

const EXPORT_TIMEOUT_MS = 60_000;

/** The matching entries of a period, or of all dates during a search, as an Excel file, or all entries of the household. Undefined if that failed. Runs on the server only. */
export async function fetchExport(
  householdId: string,
  matching?: { period: Period; filters: Filters },
): Promise<Blob | undefined> {
  const { data, error, response } = await exportEntries({
    ...backendOptions(EXPORT_TIMEOUT_MS),
    headers: await sessionHeaders(),
    path: { householdId },
    query: matching && entryQuery(matching.period, matching.filters),
  });
  if (!data) {
    console.error(
      "Exporting the entries at the backend failed:",
      response?.status,
      error,
    );
  }
  return data;
}

/** The totals of the matching entries of a period, or of all dates during a search, and their parts, over time only with an interval, or why the backend refuses the range or the search. Runs on the server only. */
export async function fetchSummary(
  householdId: string,
  period: Period,
  filters: Filters,
  interval?: Interval,
): Promise<{ summary: SummaryResponse } | { refusal: string }> {
  const { data, error, response } = await summary({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId },
    query: { ...entryQuery(period, filters), interval },
  });
  // The backend knows the rules for ranges, and its reason is written for people.
  if (response?.status === 400 && error?.detail) {
    return { refusal: error.detail };
  }
  if (!data) {
    throw new Error("Adding up the entries at the backend failed.", {
      cause: error,
    });
  }
  return { summary: data };
}

/** The matching entries of all time, added up by category, year and month. Runs on the server only. */
export async function fetchByMonth(
  householdId: string,
  filters: Filters,
): Promise<ByMonthResponse> {
  const { data, error } = await entriesByMonth({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId },
    query: filterQuery(filters),
  });
  if (!data) {
    throw new Error("Adding up the entries at the backend failed.", {
      cause: error,
    });
  }
  return data;
}

/** Undefined if the household has no such entry. Runs on the server only. */
export async function fetchEntry(
  householdId: string,
  id: string,
): Promise<EntryResponse | undefined> {
  // Anything else in the address could lead to another endpoint, such as "recent".
  if (!isId(id)) {
    return undefined;
  }
  const { data, error, response } = await entry({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId, id },
  });
  if (response?.status === 404) {
    return undefined;
  }
  if (!data) {
    throw new Error("Reading an entry from the backend failed.", {
      cause: error,
    });
  }
  return data;
}

/** For each foreign currency the household has used in the last two years. Runs on the server only. */
export async function fetchLastRates(
  householdId: string,
): Promise<ExchangeRateResponse[]> {
  const { data, error } = await exchangeRates({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId },
  });
  if (!data) {
    throw new Error("Reading the exchange rates from the backend failed.", {
      cause: error,
    });
  }
  return data;
}
