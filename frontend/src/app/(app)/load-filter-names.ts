import { getTranslations } from "next-intl/server";
import { fetchCategories } from "@/categories/categories";
import { fetchMembers } from "@/household/members";
import type { Language } from "@/i18n/language";
import { NO_CATEGORY, type Filters } from "@/spendings/filters";

/**
 * Runs on the server only. What the filters are called, such as "Groceries, Eating out · Sam". Empty
 * without filters. Asks the backend only for the names it needs.
 */
export async function loadFilterNames(
  householdId: string,
  { categories, members }: Filters,
  language: Language,
): Promise<string> {
  const [ofHousehold, people, t] = await Promise.all([
    categories.some((id) => id !== NO_CATEGORY)
      ? fetchCategories(householdId, language)
      : [],
    members.length > 0 ? fetchMembers(householdId, language) : [],
    getTranslations(),
  ]);
  const categoryNames = categories.map((id) =>
    id === NO_CATEGORY
      ? t("spendings.noCategory")
      : (ofHousehold.find((category) => category.id === id)?.name ??
        t("filters.unknownCategory")),
  );
  const memberNames = members.map(
    (id) =>
      people.find(({ userId }) => userId === id)?.displayName ??
      t("filters.unknownMember"),
  );
  return [categoryNames, memberNames]
    .filter((names) => names.length > 0)
    .map((names) => names.join(", "))
    .join(" · ");
}
