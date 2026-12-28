import { backendOptions } from "@/api/backend";
import { actions, type ActionsResponse } from "@/api/generated";
import { sessionHeaders } from "@/session/session";

/** The most actions the backend sends at once. */
const MAX_LIMIT = 100_000;

/** What happened in the household, newest first. Only the owner may read it. Runs on the server only. */
export async function fetchLog(
  householdId: string,
  limit: number,
): Promise<ActionsResponse> {
  const { data, error } = await actions({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId },
    query: { limit: Math.min(limit, MAX_LIMIT) },
  });
  if (!data) {
    throw new Error("Reading the log from the backend failed.", {
      cause: error,
    });
  }
  return data;
}
