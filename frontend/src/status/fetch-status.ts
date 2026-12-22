import { status, type StatusResponse } from "@/api/generated";

// The backend itself gives up on the database after 3 seconds.
const TIMEOUT_MS = 5000;

/** Runs on the server only. Returns undefined when the backend gives no usable answer; the cause goes to the log. */
export async function fetchStatus(): Promise<StatusResponse | undefined> {
  try {
    const { data } = await status({
      baseUrl: process.env.BACKEND_URL || "http://backend:8080",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      throwOnError: true,
    });
    return data;
  } catch (error) {
    console.error("Reading the status from the backend failed:", error);
    return undefined;
  }
}
