import type { Category } from "@/api/generated";

export type CategoryKind = Category["kind"];

/** What the address may contain. Anyone can type anything there. */
export type KindParams = { kind?: string | string[] };

/** The kind in the address. Without a valid one, it is spendings. */
export function kindIn(params: KindParams): CategoryKind {
  return chosenKindIn(params) ?? "SPENDING";
}

/** The kind in the address, for a page that can show both. Undefined without a valid one. */
export function chosenKindIn({ kind }: KindParams): CategoryKind | undefined {
  return kind === "income"
    ? "INCOME"
    : kind === "spending"
      ? "SPENDING"
      : undefined;
}
