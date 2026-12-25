import { getTranslations } from "next-intl/server";
import type { Category, Member } from "@/api/generated";
import { fetchCategories } from "@/categories/categories";
import { fetchMembers } from "@/household/members";
import type { Language } from "@/i18n/language";
import { NO_CATEGORY, type Filters } from "@/spendings/filters";

/** Runs on the server only. Like filterNames(), but asks the backend for the names, and only for those it needs. */
export async function loadFilterNames(
  householdId: string,
  filters: Filters,
  language: Language,
): Promise<string> {
  const [categories, members] = await Promise.all([
    filters.categories.some((id) => id !== NO_CATEGORY)
      ? fetchCategories(householdId, language)
      : [],
    filters.members.length > 0 ? fetchMembers(householdId, language) : [],
  ]);
  return filterNames(filters, categories, members);
}

/**
 * Runs on the server only. What the filters are called, such as "Groceries, Eating out · Sam". Empty
 * without filters.
 */
export async function filterNames(
  filters: Filters,
  categories: Category[],
  members: Member[],
): Promise<string> {
  const t = await getTranslations();
  const categoryNames = filters.categories.map((id) =>
    id === NO_CATEGORY
      ? t("spendings.noCategory")
      : (categories.find((category) => category.id === id)?.name ??
        t("filters.unknownCategory")),
  );
  const memberNames = filters.members.map(
    (id) =>
      members.find(({ userId }) => userId === id)?.displayName ??
      t("filters.unknownMember"),
  );
  return [categoryNames, memberNames]
    .filter((names) => names.length > 0)
    .map((names) => names.join(", "))
    .join(" · ");
}
