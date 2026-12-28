import { getLocale, getTranslations } from "next-intl/server";
import { formatDay } from "@/entries/format";
import type { LogFilters } from "@/log/filters";
import type { Choice } from "../choice-field";

/** Runs on the server only. What the filters are called, such as "Sign-ins · Sam · from 1 Dec 2026". Empty without filters. */
export async function logFilterNames(
  { kinds, members, from, to }: LogFilters,
  offered: Choice[],
): Promise<string> {
  const t = await getTranslations();
  const language = await getLocale();
  const [first, last] = [from, to].map(
    (day) => day && formatDay(day, language, true),
  );
  return [
    kinds.map((kind) => t(`log.kinds.${kind}`)).join(", "),
    members
      .map(
        (id) =>
          offered.find((member) => member.id === id)?.name ??
          t("filters.unknownMember"),
      )
      .join(", "),
    first && last
      ? `${first} – ${last}`
      : first
        ? t("log.from", { day: first })
        : last && t("log.until", { day: last }),
  ]
    .filter(Boolean)
    .join(" · ");
}
