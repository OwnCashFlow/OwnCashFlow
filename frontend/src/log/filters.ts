import type { ActionsData } from "@/api/generated";
import { isId } from "@/entries/filters";
import { isDate } from "@/entries/period";

type Query = NonNullable<ActionsData["query"]>;
export type ActionKind = NonNullable<Query["kind"]>[number];

/** In the order to offer them. */
export const ACTION_KINDS: ActionKind[] = [
  "ENTRIES_ADDED",
  "ENTRIES_CHANGED",
  "ENTRIES_DELETED",
  "CATEGORIES",
  "HOUSEHOLD",
  "ACCOUNTS",
  "SIGN_INS",
];

/** Which actions the log shows. Any value matches within a group, and an empty group matches everything. */
export type LogFilters = {
  kinds: ActionKind[];
  /** The IDs of those who acted. */
  members: string[];
  /** The first day, such as "2026-12-20". */
  from?: string;
  /** The last day. */
  to?: string;
};

export const NO_LOG_FILTERS: LogFilters = { kinds: [], members: [] };

/** What an address may contain. Anyone can type anything there. */
export type LogFilterParams = {
  kind?: string | string[];
  member?: string | string[];
  from?: string | string[];
  to?: string | string[];
};

/** Leaves out what can't be right. An ID the household doesn't have stays, and matches nothing. */
export function logFiltersIn({
  kind,
  member,
  from,
  to,
}: LogFilterParams): LogFilters {
  const kinds = [kind ?? []].flat();
  const members = [member ?? []].flat().map((id) => id.toLowerCase());
  return {
    kinds: ACTION_KINDS.filter((kind) => kinds.includes(inAddress(kind))),
    members: [...new Set(members)].filter(isId),
    from: isDate(from) ? from : undefined,
    to: isDate(to) ? to : undefined,
  };
}

/** As names and values for an address. */
export function logFilterPairs({
  kinds,
  members,
  from,
  to,
}: LogFilters): [keyof LogFilterParams, string][] {
  return [
    ...kinds.map((kind): ["kind", string] => ["kind", inAddress(kind)]),
    ...members.map((id): ["member", string] => ["member", id]),
    ...(from ? [["from", from] as ["from", string]] : []),
    ...(to ? [["to", to] as ["to", string]] : []),
  ];
}

/** The address of the log with these filters. With a limit, it shows up to so many actions. */
export function pathOfLog(filters: LogFilters, limit?: number): string {
  const params = new URLSearchParams([
    ...(limit ? [["limit", String(limit)]] : []),
    ...logFilterPairs(filters),
  ]).toString();
  return params ? `/log?${params}` : "/log";
}

/** As the backend takes them. */
export function logFilterQuery(
  { kinds, members, from, to }: LogFilters,
  timeZone: string,
): Omit<Query, "limit"> {
  return {
    kind: kinds,
    memberId: members,
    from,
    to,
    timeZone: from || to ? timeZone : undefined,
  };
}

/** Such as "entries-deleted". */
function inAddress(kind: ActionKind): string {
  return kind.toLowerCase().replaceAll("_", "-");
}
