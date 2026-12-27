import type { Category } from "@/api/generated";

export type CategoryKind = Category["kind"];

/** What the address may contain. Anyone can type anything there. */
export type KindParams = { kind?: string | string[] };

/** The kind in the address. Without a valid one, it is spendings. */
export function kindIn({ kind }: KindParams): CategoryKind {
  return kind === "income" ? "INCOME" : "SPENDING";
}
