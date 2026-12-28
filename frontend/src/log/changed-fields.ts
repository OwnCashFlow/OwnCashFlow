import type { EntryValues } from "@/api/generated";

/** In the order to show them. */
const FIELDS = [
  "type",
  "date",
  "amount",
  "rate",
  "converted",
  "category",
  "member",
  "note",
] as const;

export type EntryField = (typeof FIELDS)[number];

/** Which fields of an entry differ. The rate and the converted amount count only with a foreign currency. */
export function changedFields(
  before: EntryValues,
  after: EntryValues,
  baseCurrency: string,
): EntryField[] {
  const isForeign = [before, after].some(
    ({ currency }) => currency !== baseCurrency,
  );
  return FIELDS.filter(
    (field) =>
      (isForeign || (field !== "rate" && field !== "converted")) &&
      comparable(before, field) !== comparable(after, field),
  );
}

/** Not the text people see: two members or categories can have the same name. */
function comparable(values: EntryValues, field: EntryField): string {
  switch (field) {
    case "amount":
      return `${values.amount} ${values.currency}`;
    case "rate":
      return `${values.exchangeRate} ${values.rateDirection} ${values.currency}`;
    case "converted":
      return values.baseAmount;
    case "category":
      return values.category?.id ?? "";
    case "member":
      return values.member.userId;
    case "note":
      return values.note ?? "";
    default:
      return values[field];
  }
}
