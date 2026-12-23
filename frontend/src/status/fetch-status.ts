import { backendOptions } from "@/api/backend";
import { status, type StatusResponse } from "@/api/generated";

/** Runs on the server only. Returns undefined when the backend gives no usable answer; the cause goes to the log. */
export async function fetchStatus(): Promise<StatusResponse | undefined> {
  try {
    const { data } = await status({
      ...backendOptions(),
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
