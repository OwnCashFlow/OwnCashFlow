import { getTranslations } from "next-intl/server";
import { fetchCategories } from "@/categories/categories";
import type { CategoryKind } from "@/categories/kind";
import { filterPairs, NO_CATEGORY, type Filters } from "@/entries/filters";
import { fetchMembers } from "@/household/members";
import type { Language } from "@/i18n/language";
import { filterNames } from "../filter-names";
import { offeredOnly, type FilterChoices } from "./filter-fields";

type LoadedFilters = {
  choices: FilterChoices;
  /** What the filters of the address are called. Empty without filters. */
  names: string;
  /** Whether the buttons can show all filters of the address. Only one typed by hand can have others. */
  allOffered: boolean;
};

/**
 * Runs on the server only. What a page needs to show its filters and to offer others, with the categories of the
 * chosen kind or of both.
 */
export async function loadFilters(
  householdId: string,
  filters: Filters,
  language: Language,
  withBothKinds = false,
): Promise<LoadedFilters> {
  const [categories, members, t] = await Promise.all([
    fetchCategories(householdId, language),
    fetchMembers(householdId, language),
    getTranslations("entries"),
  ]);
  // Old entries can have archived categories and inactive members.
  function categoriesOf(kind: CategoryKind) {
    const offered = categories.filter((category) => category.kind === kind);
    return [
      ...offered.filter(({ archived }) => !archived),
      { id: NO_CATEGORY, name: t("noCategory") },
      ...offered.filter(({ archived }) => archived),
    ].map(({ id, name }) => ({ id, name }));
  }
  const choices = {
    withBothKinds,
    categories: {
      SPENDING: categoriesOf("SPENDING"),
      INCOME: categoriesOf("INCOME"),
    },
    members: [
      ...members.filter(({ active }) => active),
      ...members.filter(({ active }) => !active),
    ].map(({ userId, displayName }) => ({ id: userId, name: displayName })),
  };
  return {
    choices,
    names: await filterNames(filters, categories, members),
    allOffered:
      filterPairs(offeredOnly(choices, filters)).length ===
      filterPairs(filters).length,
  };
}
