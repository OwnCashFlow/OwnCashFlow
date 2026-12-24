import { backendOptions } from "@/api/backend";
import {
  exchangeRates,
  recentSpendings,
  type ExchangeRateResponse,
  type SpendingResponse,
} from "@/api/generated";
import { sessionHeaders } from "@/session/session";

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
