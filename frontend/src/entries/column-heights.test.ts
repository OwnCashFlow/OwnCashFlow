import { expect, test } from "vitest";
import { columnHeights } from "./column-heights";

test("heights are whole numbers relative to the largest amount", () => {
  expect(columnHeights(["620.00", "310.00", "0.00", "155.10"])).toEqual([1000, 500, 0, 251]);
  expect(columnHeights(["3", "1"])).toEqual([1000, 334]);
  // Stored when the currency still had decimals.
  expect(columnHeights(["12.50", "500"])).toEqual([25, 1000]);
});

test("amounts too large for floating point keep their order, and tiny ones stay visible", () => {
  expect(
    columnHeights(["99999999999999999999.99", "49999999999999999999.99", "50000000000000000000.00", "0.01"]),
  ).toEqual([1000, 500, 501, 1]);
});

test("without any amount above 0, there are no columns", () => {
  expect(columnHeights(["0.00", "0.00"])).toEqual([0, 0]);
});
