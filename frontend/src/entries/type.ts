import type { EntryResponse } from "@/api/generated";
import type { CategoryKind } from "@/categories/kind";

export type EntryType = EntryResponse["type"];

/** In the order to offer them. */
export const ENTRY_TYPES: EntryType[] = ["SPENDING", "REFUND", "INCOME"];

/** Which categories an entry can have. A refund belongs to the spendings. */
export function kindOf(type: EntryType): CategoryKind {
  return type === "INCOME" ? "INCOME" : "SPENDING";
}
