import type { SummaryData } from "@/api/generated";

/** Which spendings a page shows. Any value matches within a group, and an empty group matches everything. */
export type Filters = {
  /** IDs, and NO_CATEGORY for spendings without one. */
  categories: string[];
  /** The IDs of those who paid. */
  members: string[];
};

/** What an address may contain. Anyone can type anything there. */
export type FilterParams = {
  category?: string | string[];
  member?: string | string[];
};

export const NO_CATEGORY = "none";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function isId(text: string): boolean {
  return UUID.test(text);
}

/** Leaves out what can't be an ID. An ID the household doesn't have stays, and matches nothing. */
export function filtersIn({ category, member }: FilterParams): Filters {
  return {
    categories: valuesOf(category).filter(
      (value) => value === NO_CATEGORY || isId(value),
    ),
    members: valuesOf(member).filter(isId),
  };
}

/** As names and values for an address. */
export function filterEntries({
  categories,
  members,
}: Filters): [keyof FilterParams, string][] {
  return [
    ...categories.map((id): ["category", string] => ["category", id]),
    ...members.map((id): ["member", string] => ["member", id]),
  ];
}

/** The address of a page with the filters added. The address may already have other values. */
export function withFilters(
  path: string,
  filters: Filters = { categories: [], members: [] },
): string {
  const params = new URLSearchParams(filterEntries(filters)).toString();
  if (!params) {
    return path;
  }
  return `${path}${path.includes("?") ? "&" : "?"}${params}`;
}

/** As the backend takes them. */
export function filterQuery({
  categories,
  members,
}: Filters): Pick<
  SummaryData["query"],
  "categoryId" | "withoutCategory" | "paidBy"
> {
  return {
    categoryId: categories.filter((id) => id !== NO_CATEGORY),
    withoutCategory: categories.includes(NO_CATEGORY) || undefined,
    paidBy: members,
  };
}

/** Each value once, with IDs as the backend writes them. */
function valuesOf(param: string | string[] | undefined): string[] {
  return [
    ...new Set([param ?? []].flat().map((value) => value.toLowerCase())),
  ];
}
