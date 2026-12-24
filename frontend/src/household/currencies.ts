import { backendOptions } from "@/api/backend";
import { currencies } from "@/api/generated";
import type { Language } from "@/i18n/language";
import { sessionHeaders } from "@/session/session";

export type Currency = { code: string; decimals: number; name: string };

/** Runs on the server only. The backend knows the codes, and Node.js their names. */
export async function fetchCurrencies(
  language: Language,
): Promise<Currency[]> {
  const { data, error } = await currencies({
    ...backendOptions(),
    headers: await sessionHeaders(),
  });
  if (!data) {
    throw new Error("Reading the currencies from the backend failed.", {
      cause: error,
    });
  }
  const names = new Intl.DisplayNames(language, { type: "currency" });
  return data.map(({ code, decimals }) => ({
    code,
    decimals,
    name: names.of(code) ?? code,
  }));
}
