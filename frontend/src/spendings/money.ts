import type { ExchangeRateResponse } from "@/api/generated";

export type RateDirection = ExchangeRateResponse["direction"];

/** The same limits as in Money.java. */
const MAX_INTEGER_DIGITS = 12;
const PLAIN_NUMBER = /^[0-9]{1,12}(\.[0-9]{1,12})?$/;

/** Only the first comma, so that the backend refuses thousands separators. */
export function withDecimalPoint(entered: string): string {
  return entered.trim().replace(",", ".");
}

/**
 * Previews what the backend will calculate, by the same rules as Money.convert there: exact, rounded once,
 * half up. Returns undefined while a number is missing or invalid, or when the result is too large.
 */
export function convert(
  amount: string,
  rate: string,
  direction: RateDirection,
  baseDecimals: number,
): string | undefined {
  const a = parse(amount);
  const r = parse(rate);
  if (!a || !r) {
    return undefined;
  }
  const [numerator, denominator] =
    direction === "TO_BASE"
      ? [a.digits * r.digits, powerOfTen(a.decimals + r.decimals)]
      : [a.digits * powerOfTen(r.decimals), r.digits * powerOfTen(a.decimals)];
  const two = BigInt(2);
  // BigInt division cuts off, so adding a half first rounds half up.
  const rounded =
    (two * numerator * powerOfTen(baseDecimals) + denominator) /
    (two * denominator);
  if (rounded >= powerOfTen(MAX_INTEGER_DIGITS + baseDecimals)) {
    return undefined;
  }
  const digits = String(rounded).padStart(baseDecimals + 1, "0");
  const point = digits.length - baseDecimals;
  return baseDecimals === 0
    ? digits
    : `${digits.slice(0, point)}.${digits.slice(point)}`;
}

/** "25.30" becomes 2530 with 2 decimals. */
function parse(text: string) {
  if (!PLAIN_NUMBER.test(text)) {
    return undefined;
  }
  const [integer, fraction = ""] = text.split(".");
  const digits = BigInt(integer + fraction);
  return digits > BigInt(0) ? { digits, decimals: fraction.length } : undefined;
}

function powerOfTen(exponent: number): bigint {
  return BigInt("1" + "0".repeat(exponent));
}
