import { expect, test } from "vitest";
import { convert, type RateDirection } from "./money";

/** The same cases as in MoneyTest.java, which explains them. Keep both alike. */
const CASES: [string, string, RateDirection, string][] = [
  ["100", "0.92", "TO_BASE", "92.00"],
  ["1000", "25.30", "FROM_BASE", "39.53"],
  ["0.50", "0.01", "TO_BASE", "0.01"],
  ["2.50", "0.01", "TO_BASE", "0.03"],
  ["1", "8", "FROM_BASE", "0.13"],
  ["0.01", "2", "FROM_BASE", "0.01"],
  ["1", "0.5", "TO_BASE", "1"],
  ["5", "2", "FROM_BASE", "3"],
  ["1.000", "0.0625", "TO_BASE", "0.063"],
  ["1", "16", "FROM_BASE", "0.063"],
  ["1", "0.004999999999", "TO_BASE", "0.00"],
  ["1", "1.499999999999", "TO_BASE", "1"],
  ["0.125", "0.99999", "TO_BASE", "0.125"],
  ["900000000000", "3", "FROM_BASE", "300000000000.00"],
  ["0.01", "0.1", "TO_BASE", "0.00"],
  ["999999999999", "1", "TO_BASE", "999999999999"],
];

test.each(CASES)("%s at %s %s = %s", (amount, rate, direction, expected) => {
  const decimals = expected.split(".")[1]?.length ?? 0;
  expect(convert(amount, rate, direction, decimals)).toBe(expected);
});

test("there is no preview of a result that is too large, or of incomplete numbers", () => {
  expect(convert("999999999999.99", "10", "TO_BASE", 2)).toBeUndefined();
  // Fits before rounding, but not after it.
  expect(convert("999999999999.99", "1", "TO_BASE", 0)).toBeUndefined();
  for (const invalid of ["", "0", "0.00", "1.", "1.000.5", "-1", "1e3", "abc"]) {
    expect(convert(invalid, "2", "TO_BASE", 2)).toBeUndefined();
    expect(convert("2", invalid, "FROM_BASE", 2)).toBeUndefined();
  }
});
