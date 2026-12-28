import type { SummaryData } from "@/api/generated";
import type { CategoryKind, KindParams } from "@/categories/kind";

/** Which entries a page shows. Any value matches within a group, and an empty group matches everything. */
export type Filters = {
  /** Spendings include refunds. Undefined for both kinds. */
  kind?: CategoryKind;
  /** IDs, and NO_CATEGORY for entries without one. */
  categories: string[];
  /** The IDs of members. */
  members: string[];
  /** A part of the note. It is looked for in all dates instead of the period. Only the list of entries has it. */
  search?: string;
};

/** What an address may contain. Anyone can type anything there. */
export type FilterParams = {
  category?: string | string[];
  member?: string | string[];
};

/** What the address of the list may contain besides. */
export type SearchParams = { search?: string | string[] };

export const NO_CATEGORY = "none";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function isId(text: string): boolean {
  return UUID.test(text);
}

/** The categories and members in the address. Leaves out what can't be an ID. An ID the household doesn't have stays, and matches nothing. */
export function filtersIn({ category, member }: FilterParams): Filters {
  return {
    categories: valuesOf(category).filter(
      (value) => value === NO_CATEGORY || isId(value),
    ),
    members: valuesOf(member).filter(isId),
  };
}

/** The text to search for in the address, if there is one. The backend decides whether it is too long. */
export function searchIn({ search }: SearchParams): string | undefined {
  return typeof search === "string" ? search.trim() || undefined : undefined;
}

/** As names and values for an address. */
export function filterPairs({
  kind,
  categories,
  members,
  search,
}: Filters): [keyof (KindParams & FilterParams & SearchParams), string][] {
  return [
    ...(kind ? [["kind", kind.toLowerCase()] as ["kind", string]] : []),
    ...categories.map((id): ["category", string] => ["category", id]),
    ...members.map((id): ["member", string] => ["member", id]),
    ...(search ? [["search", search] as ["search", string]] : []),
  ];
}

/** The address of a page with the filters added. The address may already have other values. */
export function withFilters(
  path: string,
  filters: Filters = { categories: [], members: [] },
): string {
  const params = new URLSearchParams(filterPairs(filters)).toString();
  if (!params) {
    return path;
  }
  return `${path}${path.includes("?") ? "&" : "?"}${params}`;
}

/** As the backend takes them, without the search, which not every endpoint has. */
export function filterQuery({
  kind,
  categories,
  members,
}: Filters): Pick<
  NonNullable<SummaryData["query"]>,
  "kind" | "categoryId" | "withoutCategory" | "memberId"
> {
  return {
    kind,
    categoryId: categories.filter((id) => id !== NO_CATEGORY),
    withoutCategory: categories.includes(NO_CATEGORY) || undefined,
    memberId: members,
  };
}

/** Each value once, with IDs as the backend writes them. */
function valuesOf(param: string | string[] | undefined): string[] {
  return [
    ...new Set([param ?? []].flat().map((value) => value.toLowerCase())),
  ];
}
