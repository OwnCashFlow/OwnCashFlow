import { status, type StatusResponse } from "@/api/generated";

// The backend itself gives up on the database after 3 seconds.
const TIMEOUT_MS = 5000;

/** Runs on the server only. Returns undefined when the backend gives no usable answer; the cause goes to the log. */
export async function fetchStatus(): Promise<StatusResponse | undefined> {
  const backendUrl = process.env.BACKEND_URL || "http://backend:8080";
  try {
    const { data } = await status({
      // The backend rejects paths that start with a double slash.
      baseUrl: backendUrl.replace(/\/+$/, ""),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      throwOnError: true,
    });
    // The types are not checked at runtime, and BACKEND_URL may point to something else.
    if (!data?.version || !data.schemaVersion) {
      throw new Error("The answer is not a status. Is BACKEND_URL correct?");
    }
    return data;
  } catch (error) {
    console.error("Reading the status from the backend failed:", error);
    return undefined;
  }
}
