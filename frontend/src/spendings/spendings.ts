import { backendOptions } from "@/api/backend";
import { recentSpendings, type SpendingResponse } from "@/api/generated";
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
