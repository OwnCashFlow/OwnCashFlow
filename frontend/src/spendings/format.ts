import type { Language } from "@/i18n/language";
import type { Month } from "./month";

/** Shows all decimals the backend sent. The amount stays text, because a number could lose digits. */
export function formatAmount(
  amount: string,
  currency: string,
  language: Language,
): string {
  const decimals = amount.split(".")[1]?.length ?? 0;
  return new Intl.NumberFormat(language, {
    style: "currency",
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount as Intl.StringNumericLiteral);
}

/** Zero with the decimals of the currency, as a hint in an empty field. */
export function amountPlaceholder(
  decimals: number,
  language: Language,
): string {
  return new Intl.NumberFormat(language, {
    minimumFractionDigits: decimals,
  }).format(0);
}

/** Turns "25.3" into "25,3" where people write a comma. Keeps every digit, because the number may be saved again. */
export function formatNumber(number: string, language: Language): string {
  const separator = new Intl.NumberFormat(language)
    .formatToParts(1.5)
    .find(({ type }) => type === "decimal")?.value;
  return number.replace(".", separator ?? ".");
}

/** Turns "68.1" into "68,1%" where people write a comma. */
export function formatPercentage(share: string, language: Language): string {
  return `${formatNumber(share, language)}%`;
}

/** Turns "2026-12-20" into "20 Dec", with the year if it isn't the current one. */
export function formatDay(date: string, language: Language): string {
  const isThisYear = date.startsWith(`${new Date().getFullYear()}-`);
  return format(date, language, {
    day: "numeric",
    month: "short",
    year: isThisYear ? undefined : "numeric",
  });
}

/** Turns "2026-12-20" into "Sun 20 December", as a heading below the month. */
export function formatWeekday(date: string, language: Language): string {
  return format(date, language, {
    weekday: "short",
    day: "numeric",
    month: "long",
  });
}

/** Turns "2026-12" into "December 2026". */
export function formatMonth(month: Month, language: Language): string {
  return format(month, language, { month: "long", year: "numeric" });
}

/** Turns "2026-12" into "Dec 26", which fits below a column. */
export function formatShortMonth(month: Month, language: Language): string {
  return format(month, language, { month: "short", year: "2-digit" });
}

function format(
  date: string,
  language: Language,
  options: Intl.DateTimeFormatOptions,
): string {
  // The day comes first, as in the design. Plain "en" would put the month first.
  return new Intl.DateTimeFormat(language === "en" ? "en-GB" : language, {
    ...options,
    // A date without a time is read as UTC, so any other time zone could show the day before.
    timeZone: "UTC",
  }).format(new Date(date));
}
