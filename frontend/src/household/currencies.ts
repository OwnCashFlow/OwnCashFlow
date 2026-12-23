import { backendOptions } from "@/api/backend";
import { currencies } from "@/api/generated";
import { sessionHeaders } from "@/session/session";

export type Currency = { code: string; name: string };

/** Runs on the server only. The backend knows the codes, and Node.js their English names. */
export async function fetchCurrencies(): Promise<Currency[]> {
  const { data, error } = await currencies({
    ...backendOptions(),
    headers: await sessionHeaders(),
  });
  if (!data) {
    throw new Error("Reading the currencies from the backend failed.", {
      cause: error,
    });
  }
  const names = new Intl.DisplayNames("en", { type: "currency" });
  return data.map((code) => ({ code, name: names.of(code) ?? code }));
}
