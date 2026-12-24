import type { Language } from "@/i18n/language";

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

/** Turns "25.3" into "25,3" where people write a comma. Keeps every digit, because the rate may be saved again. */
export function formatRate(rate: string, language: Language): string {
  const separator = new Intl.NumberFormat(language)
    .formatToParts(1.5)
    .find(({ type }) => type === "decimal")?.value;
  return rate.replace(".", separator ?? ".");
}

/** Turns "2026-12-20" into "20 Dec", with the year if it isn't the current one. */
export function formatDay(date: string, language: Language): string {
  const isThisYear = date.startsWith(`${new Date().getFullYear()}-`);
  // The day comes first, as in the design. Plain "en" would put the month first.
  return new Intl.DateTimeFormat(language === "en" ? "en-GB" : language, {
    day: "numeric",
    month: "short",
    year: isThisYear ? undefined : "numeric",
    // A date without a time is read as UTC, so any other time zone could show the day before.
    timeZone: "UTC",
  }).format(new Date(date));
}
