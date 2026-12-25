/** As high as the chart. */
export const HIGHEST_COLUMN = 1000;

/**
 * How high to draw each amount next to the others: whole numbers from 0 to 1000, where 1000 is the largest amount.
 * Rounded up, so that only an amount of 0 has no column. The chart needs numbers, but amounts must not lose digits,
 * so only these heights are ever numbers. The backend sends all amounts with the same decimals, and none below 0.
 */
export function columnHeights(amounts: string[]): number[] {
  const digits = amounts.map((amount) => BigInt(amount.replace(".", "")));
  const zero = BigInt(0);
  const highest = digits.reduce((a, b) => (a > b ? a : b), zero);
  if (highest === zero) {
    return digits.map(() => 0);
  }
  return digits.map((amount) =>
    Number(
      (amount * BigInt(HIGHEST_COLUMN) + highest - BigInt(1)) / highest,
    ),
  );
}
