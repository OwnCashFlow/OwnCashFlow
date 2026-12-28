/** The height of the largest amount, whether it is above or below 0. */
export const HIGHEST_COLUMN = 1000;

type ColumnHeights = {
  /** Whole numbers from -1000 to 1000. Amounts below 0 have columns below the line. */
  heights: number[];
  /** The index of the first largest amount. Undefined if none is above 0. */
  highest?: number;
};

/**
 * How high to draw each amount next to the others. Rounded away from 0, so that every other amount has a column.
 * The chart needs numbers, but amounts must not lose digits, so only these heights are ever numbers.
 */
export function columnHeights(amounts: string[]): ColumnHeights {
  const parts = amounts.map((amount) => amount.split("."));
  // Old amounts can have more decimals than others, if the currency had more then.
  const decimals = Math.max(
    0,
    ...parts.map(([, fraction = ""]) => fraction.length),
  );
  // The sign stays, also of "-0.50".
  const digits = parts.map(([integer, fraction = ""]) =>
    BigInt(integer + fraction.padEnd(decimals, "0")),
  );
  const zero = BigInt(0);
  const highest = digits.reduce((a, b) => (a > b ? a : b), zero);
  const largest = digits.map(sizeOf).reduce((a, b) => (a > b ? a : b), zero);
  return {
    heights: digits.map((amount) => {
      if (amount === zero) {
        return 0;
      }
      const height = Number(
        (sizeOf(amount) * BigInt(HIGHEST_COLUMN) + largest - BigInt(1)) /
          largest,
      );
      return amount > zero ? height : -height;
    }),
    highest: highest > zero ? digits.indexOf(highest) : undefined,
  };
}

/** Without the sign. */
function sizeOf(amount: bigint): bigint {
  return amount < BigInt(0) ? -amount : amount;
}
