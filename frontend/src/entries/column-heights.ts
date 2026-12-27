/** As high as the chart. */
export const HIGHEST_COLUMN = 1000;

/**
 * How high to draw each amount next to the others: whole numbers from 0 to 1000, where 1000 is the largest amount.
 * Rounded up, so that every amount above 0 has a column. The chart needs numbers, but amounts must not lose digits,
 * so only these heights are ever numbers. Amounts below 0 have no column.
 */
export function columnHeights(amounts: string[]): number[] {
  const parts = amounts.map((amount) => amount.split("."));
  // Old amounts can have more decimals than others, if the currency had more then.
  const decimals = Math.max(
    0,
    ...parts.map(([, fraction = ""]) => fraction.length),
  );
  const digits = parts.map(([integer, fraction = ""]) =>
    BigInt(integer + fraction.padEnd(decimals, "0")),
  );
  const zero = BigInt(0);
  const highest = digits.reduce((a, b) => (a > b ? a : b), zero);
  if (highest === zero) {
    return digits.map(() => 0);
  }
  return digits.map((amount) =>
    amount > zero
      ? Number(
          (amount * BigInt(HIGHEST_COLUMN) + highest - BigInt(1)) / highest,
        )
      : 0,
  );
}
