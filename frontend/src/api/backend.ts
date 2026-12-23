// The backend itself gives up on the database after 3 seconds.
const TIMEOUT_MS = 5000;

/** Options for every call to the generated API client. For the server only. */
export function backendOptions() {
  const backendUrl = process.env.BACKEND_URL || "http://backend:8080";
  return {
    // The backend rejects paths that start with a double slash.
    baseUrl: backendUrl.replace(/\/+$/, ""),
    cache: "no-store" as const,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  };
}
