// The backend itself gives up on the database after 3 seconds.
const TIMEOUT_MS = 5000;

/** Options for every call to the generated API client, with more time for a slow one. For the server only. */
export function backendOptions(timeoutMs = TIMEOUT_MS) {
  const backendUrl = process.env.BACKEND_URL || "http://backend:8080";
  return {
    // The backend rejects paths that start with a double slash.
    baseUrl: backendUrl.replace(/\/+$/, ""),
    cache: "no-store" as const,
    signal: AbortSignal.timeout(timeoutMs),
  };
}
