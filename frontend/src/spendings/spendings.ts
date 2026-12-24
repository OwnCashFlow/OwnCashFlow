import { backendOptions } from "@/api/backend";
import {
  exchangeRates,
  recentSpendings,
  spendings,
  type ExchangeRateResponse,
  type SpendingResponse,
} from "@/api/generated";
import { sessionHeaders } from "@/session/session";
import { daysOf, type Month } from "./month";

/** Runs on the server only. The last ones the household entered, newest first, whatever their date. */
export async function fetchRecentSpendings(): Promise<SpendingResponse[]> {
  const { data, error } = await recentSpendings({
    ...backendOptions(),
    headers: await sessionHeaders(),
  });
  if (!data) {
    throw new Error("Reading the spendings from the backend failed.", {
      cause: error,
    });
  }
  return data;
}

/** The spendings of a month, newest date first. Runs on the server only. */
export async function fetchSpendings(
  month: Month,
): Promise<SpendingResponse[]> {
  const { data, error } = await spendings({
    ...backendOptions(),
    headers: await sessionHeaders(),
    query: daysOf(month),
  });
  if (!data) {
    throw new Error("Reading the spendings from the backend failed.", {
      cause: error,
    });
  }
  return data;
}

/** For each foreign currency the household has used in the last two years. Runs on the server only. */
export async function fetchLastRates(): Promise<ExchangeRateResponse[]> {
  const { data, error } = await exchangeRates({
    ...backendOptions(),
    headers: await sessionHeaders(),
  });
  if (!data) {
    throw new Error("Reading the exchange rates from the backend failed.", {
      cause: error,
    });
  }
  return data;
}
