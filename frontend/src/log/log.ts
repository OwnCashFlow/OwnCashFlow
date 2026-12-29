import { backendOptions } from "@/api/backend";
import { actions, type ActionsResponse } from "@/api/generated";
import { sessionHeaders } from "@/session/session";
import { logFilterQuery, type LogFilters } from "./filters";

/** The most actions the backend sends at once. */
const MAX_LIMIT = 100_000;

/**
 * What happened in the household and matches the filters, newest first, or why the backend refuses the days. They
 * start and end in the time zone. Only the owner may read it. Runs on the server only.
 */
export async function fetchLog(
  householdId: string,
  filters: LogFilters,
  timeZone: string,
  limit: number,
): Promise<ActionsResponse | { refusal: string }> {
  const { data, error, response } = await actions({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId },
    query: {
      ...logFilterQuery(filters, timeZone),
      limit: Math.min(limit, MAX_LIMIT),
    },
  });
  // The backend knows the rules for days, and its reason is written for people.
  if (response?.status === 400 && error?.detail) {
    return { refusal: error.detail };
  }
  if (!data) {
    throw new Error("Reading the log from the backend failed.", {
      cause: error,
    });
  }
  return data;
}
