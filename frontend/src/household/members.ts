import { backendOptions } from "@/api/backend";
import { members, type Member } from "@/api/generated";
import type { Language } from "@/i18n/language";
import { sessionHeaders } from "@/session/session";

/**
 * Runs on the server only. The members of a household: the owner first, then by name. The
 * backend's order doesn't know the language, and puts Ґ, Є, І and Ї after Я.
 */
export async function fetchMembers(
  householdId: string,
  language: Language,
): Promise<Member[]> {
  const { data, error } = await members({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId },
  });
  if (!data) {
    throw new Error("Reading the members from the backend failed.", {
      cause: error,
    });
  }
  const { compare } = new Intl.Collator(language);
  return data.sort(
    (a, b) =>
      Number(b.role === "OWNER") - Number(a.role === "OWNER") ||
      compare(a.displayName, b.displayName) ||
      compare(a.username, b.username),
  );
}
