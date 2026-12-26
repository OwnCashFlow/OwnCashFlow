import { backendOptions } from "@/api/backend";
import {
  exchangeRates,
  recentSpendings,
  spending,
  spendings,
  spendingsByMonth,
  summary,
  type ByMonthResponse,
  type ExchangeRateResponse,
  type SpendingResponse,
  type SummaryResponse,
} from "@/api/generated";
import { sessionHeaders } from "@/session/session";
import { filterQuery, isId, type Filters } from "./filters";
import { intervalOf, rangeOf, type Period } from "./period";

/** Runs on the server only. The last ones the household entered, newest first, whatever their date. */
export async function fetchRecentSpendings(
  householdId: string,
): Promise<SpendingResponse[]> {
  const { data, error } = await recentSpendings({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId },
  });
  if (!data) {
    throw new Error("Reading the spendings from the backend failed.", {
      cause: error,
    });
  }
  return data;
}

/** The newest matching spendings of a period, newest first, or why the backend refuses the range. Runs on the server only. */
export async function fetchSpendings(
  householdId: string,
  period: Period,
  filters: Filters,
  limit: number,
): Promise<{ spendings: SpendingResponse[] } | { refusal: string }> {
  const { data, error, response } = await spendings({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId },
    query: { ...rangeOf(period), ...filterQuery(filters), limit },
  });
  // The backend knows the rules for ranges, and its reason is written for people.
  if (response?.status === 400 && error?.detail) {
    return { refusal: error.detail };
  }
  if (!data) {
    throw new Error("Reading the spendings from the backend failed.", {
      cause: error,
    });
  }
  return { spendings: data };
}

/** The total of the matching spendings of a period and its parts, or why the backend refuses the range. Runs on the server only. */
export async function fetchSummary(
  householdId: string,
  period: Period,
  filters: Filters,
): Promise<{ summary: SummaryResponse } | { refusal: string }> {
  const { data, error, response } = await summary({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId },
    query: {
      ...rangeOf(period),
      ...filterQuery(filters),
      interval: intervalOf(period),
    },
  });
  // The backend knows the rules for ranges, and its reason is written for people.
  if (response?.status === 400 && error?.detail) {
    return { refusal: error.detail };
  }
  if (!data) {
    throw new Error("Adding up the spendings at the backend failed.", {
      cause: error,
    });
  }
  return { summary: data };
}

/** The matching spendings of all time, added up by category, year and month. Runs on the server only. */
export async function fetchByMonth(
  householdId: string,
  filters: Filters,
): Promise<ByMonthResponse> {
  const { data, error } = await spendingsByMonth({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId },
    query: filterQuery(filters),
  });
  if (!data) {
    throw new Error("Adding up the spendings at the backend failed.", {
      cause: error,
    });
  }
  return data;
}

/** Undefined if the household has no such spending. Runs on the server only. */
export async function fetchSpending(
  householdId: string,
  id: string,
): Promise<SpendingResponse | undefined> {
  // Anything else in the address could lead to another endpoint, such as "recent".
  if (!isId(id)) {
    return undefined;
  }
  const { data, error, response } = await spending({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId, id },
  });
  if (response?.status === 404) {
    return undefined;
  }
  if (!data) {
    throw new Error("Reading a spending from the backend failed.", {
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
