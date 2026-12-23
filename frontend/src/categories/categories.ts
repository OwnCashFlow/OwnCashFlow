import { backendOptions } from "@/api/backend";
import { categories, type Category } from "@/api/generated";
import type { Language } from "@/i18n/language";
import { sessionHeaders } from "@/session/session";

/**
 * Runs on the server only. All categories of the household of the person who is signed in, including
 * archived ones, by name. The backend doesn't know the language, so it can't sort them.
 */
export async function fetchCategories(language: Language): Promise<Category[]> {
  const { data, error } = await categories({
    ...backendOptions(),
    headers: await sessionHeaders(),
  });
  if (!data) {
    throw new Error("Reading the categories from the backend failed.", {
      cause: error,
    });
  }
  const { compare } = new Intl.Collator(language);
  return data.sort((a, b) => compare(a.name, b.name));
}
