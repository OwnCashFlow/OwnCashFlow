import { expect, test } from "vitest";
import { formatColumn } from "./format";

test("the date below a column leaves out what is the same for all columns", () => {
  const label = (from: string, to: string, interval: "DAY" | "MONTH" | "YEAR", language: "en" | "uk" = "en") =>
    formatColumn(from, interval, { from, to }, language);
  expect(label("2025-12-01", "2025-12-31", "DAY")).toBe("1");
  expect(label("2025-12-28", "2026-01-05", "DAY")).toBe("28 Dec");
  expect(label("2025-12-28", "2026-01-05", "DAY", "uk")).toBe("28 груд.");
  expect(label("2026-01-01", "2026-12-31", "MONTH")).toBe("Jan");
  expect(label("2025-12-28", "2026-12-31", "MONTH")).toBe("12/2025");
  expect(label("2025-12-28", "2026-12-31", "MONTH", "uk")).toBe("12.2025");
  expect(label("2016-05-20", "2026-03-10", "YEAR")).toBe("2016");
});
