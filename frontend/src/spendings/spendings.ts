import { backendOptions } from "@/api/backend";
import {
  exchangeRates,
  recentSpendings,
  spending,
  spendings,
  summary,
  type ExchangeRateResponse,
  type SpendingResponse,
  type SummaryResponse,
} from "@/api/generated";
import { sessionHeaders } from "@/session/session";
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

/** The newest spendings of a period, newest first, or why the backend refuses the range. Runs on the server only. */
export async function fetchSpendings(
  householdId: string,
  period: Period,
  limit: number,
): Promise<{ spendings: SpendingResponse[] } | { refusal: string }> {
  const { data, error, response } = await spendings({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId },
    query: { ...rangeOf(period), limit },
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

/** The total of a period and its parts, or why the backend refuses the range. Runs on the server only. */
export async function fetchSummary(
  householdId: string,
  period: Period,
): Promise<{ summary: SummaryResponse } | { refusal: string }> {
  const { data, error, response } = await summary({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId },
    query: { ...rangeOf(period), interval: intervalOf(period) },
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

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Undefined if the household has no such spending. Runs on the server only. */
export async function fetchSpending(
  householdId: string,
  id: string,
): Promise<SpendingResponse | undefined> {
  // Anything else in the address could lead to another endpoint, such as "recent".
  if (!UUID.test(id)) {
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
