import type { Language } from "@/i18n/language";
import { monthOf, type Month } from "./month";
import type { Interval, Period } from "./period";
import type { EntryType } from "./type";

/** Shows all decimals the backend sent. The amount stays text, because a number could lose digits. */
export function formatAmount(
  amount: string,
  currency: string,
  language: Language,
  withPlus = false,
): string {
  const decimals = amount.split(".")[1]?.length ?? 0;
  return new Intl.NumberFormat(language, {
    style: "currency",
    currency,
    signDisplay: withPlus ? "always" : "auto",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount as Intl.StringNumericLiteral);
}

/** The amount of an entry, which is stored without a sign. Income and refunds get a plus sign, spendings none. */
export function formatEntryAmount(
  type: EntryType,
  amount: string,
  currency: string,
  language: Language,
): string {
  return formatAmount(amount, currency, language, type !== "SPENDING");
}

/** Like formatAmount, but without the currency, for a table that names it once. */
export function formatPlainAmount(amount: string, language: Language): string {
  const decimals = amount.split(".")[1]?.length ?? 0;
  return new Intl.NumberFormat(language, {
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

/** Turns "2026-12-20" into "20 Dec", with the year if it isn't the current one or is always wanted. */
export function formatDay(
  date: string,
  language: Language,
  alwaysWithYear = false,
): string {
  const isThisYear = date.startsWith(`${new Date().getFullYear()}-`);
  return format(date, language, {
    day: "numeric",
    month: "short",
    year: isThisYear && !alwaysWithYear ? undefined : "numeric",
  });
}

/** Turns "2026-12-20" into "Sun, 20 December", as a heading below the period. The year is only for several of them. */
export function formatWeekday(
  date: string,
  language: Language,
  withYear = false,
): string {
  return format(date, language, {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: withYear ? "numeric" : undefined,
  });
}

/** Turns "2026-12" into "December 2026". */
export function formatMonth(month: Month, language: Language): string {
  return format(month, language, { month: "long", year: "numeric" });
}

/** Turns "2026-12" into "Dec", for a column below its year. */
export function formatShortMonth(month: Month, language: Language): string {
  return format(month, language, { month: "short" });
}

/** The period as a heading: "December 2026", "2026" or "28 Dec 2025 – 5 Jan 2026". */
export function formatPeriod(period: Period, language: Language): string {
  if (period.unit === "custom") {
    return formatter(language, {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).formatRange(new Date(period.from), new Date(period.to));
  }
  return period.unit === "month"
    ? formatMonth(period.value, language)
    : period.value;
}

/**
 * Turns the start of a day, month or year into a label that fits below a column, such as "20 Dec", "12/2026" or
 * "2026". Leaves out what is the same for all columns, as in "20" within one month or "Dec" within one year.
 */
export function formatColumn(
  start: string,
  interval: Interval,
  range: { from: string; to: string },
  language: Language,
): string {
  if (interval === "YEAR") {
    return start.slice(0, 4);
  }
  if (interval === "DAY") {
    const isOneMonth = monthOf(range.from) === monthOf(range.to);
    return format(start, language, {
      day: "numeric",
      month: isOneMonth ? undefined : "short",
    });
  }
  const isOneYear = range.from.slice(0, 4) === range.to.slice(0, 4);
  return format(
    start,
    language,
    isOneYear ? { month: "short" } : { month: "2-digit", year: "numeric" },
  );
}

/** The day of a moment in a time zone, such as "2026-12-28". */
export function dayOf(moment: string, timeZone: string): string {
  // Swedish writes dates this way.
  return new Intl.DateTimeFormat("sv", { timeZone }).format(new Date(moment));
}

/** The time of a moment in a time zone, such as "19:42". */
export function formatTime(
  moment: string,
  language: Language,
  timeZone: string,
): string {
  return format(moment, language, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });
}

/** The day and time of a moment in a time zone, such as "28 Dec 2026, 19:42". */
export function formatDayAndTime(
  moment: string,
  language: Language,
  timeZone: string,
): string {
  return format(moment, language, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });
}

function format(
  date: string,
  language: Language,
  options: Intl.DateTimeFormatOptions,
): string {
  return formatter(language, options).format(new Date(date));
}

function formatter(language: Language, options: Intl.DateTimeFormatOptions) {
  // The day comes first, as in the design. Plain "en" would put the month first.
  return new Intl.DateTimeFormat(language === "en" ? "en-GB" : language, {
    // A date without a time is read as UTC, so any other time zone could show the day before.
    timeZone: "UTC",
    ...options,
  });
}
