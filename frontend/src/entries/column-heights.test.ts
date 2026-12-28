import { expect, test } from "vitest";
import { columnHeights } from "./column-heights";

test("heights are whole numbers relative to the largest amount", () => {
  expect(columnHeights(["620.00", "310.00", "0.00", "155.10"])).toEqual({
    heights: [1000, 500, 0, 251],
    highest: 0,
  });
  // Stored when the currency still had decimals.
  expect(columnHeights(["12.50", "500"])).toEqual({ heights: [25, 1000], highest: 1 });
});

test("amounts too large for floating point keep their order, and tiny ones stay visible", () => {
  expect(
    columnHeights(["49999999999999999999.99", "99999999999999999999.98", "99999999999999999999.99", "50000000000000000000.00", "0.01"]),
  ).toEqual({ heights: [500, 1000, 1000, 501, 1], highest: 2 });
});

test("amounts below 0 have columns below the line, on the same scale", () => {
  expect(columnHeights(["-480.00", "0.50", "0.60", "-0.50", "240.00"])).toEqual({
    heights: [-1000, 2, 2, -2, 500],
    highest: 4,
  });
  expect(columnHeights(["0.00", "-3"])).toEqual({ heights: [0, -1000], highest: undefined });
  expect(columnHeights(["0.00", "0.00"])).toEqual({ heights: [0, 0], highest: undefined });
});
