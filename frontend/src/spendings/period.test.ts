import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  nextPeriod,
  periodIn,
  previousPeriod,
  rangeOf,
  toMonth,
  toYear,
  type Period,
} from "./period";

beforeEach(() => {
  vi.stubEnv("TZ", "Europe/Kyiv");
  // Already 25 December here, but not yet in UTC.
  now("2026-12-24T22:30Z");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

function now(time: string) {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(time) });
}

const month = (value: string): Period => ({ unit: "month", value });
const year = (value: string): Period => ({ unit: "year", value });

test("only a month or year since 2000 is a period", () => {
  expect(periodIn({ month: "2026-12" })).toEqual(month("2026-12"));
  expect(periodIn({ year: "2000" })).toEqual(year("2000"));
  for (const invalid of [undefined, "", "1999", "2026-1", "20260", ["2026"]]) {
    expect(periodIn({ month: invalid, year: invalid })).toBeUndefined();
  }
});

test("a period has a first and last day", () => {
  expect(rangeOf(month("2024-02"))).toEqual({ from: "2024-02-01", to: "2024-02-29" });
  expect(rangeOf(year("2026"))).toEqual({ from: "2026-01-01", to: "2026-12-31" });
});

test("the periods before start in 2000", () => {
  expect(previousPeriod(month("2026-01"))).toEqual(month("2025-12"));
  expect(previousPeriod(year("2001"))).toEqual(year("2000"));
  expect(previousPeriod(month("2000-01"))).toBeUndefined();
  expect(previousPeriod(year("2000"))).toBeUndefined();
});

test("the next period starts tomorrow at the latest", () => {
  expect(nextPeriod(month("2026-11"))).toEqual(month("2026-12"));
  expect(nextPeriod(year("2025"))).toEqual(year("2026"));
  // The evening of 30 December in UTC is 31 December here.
  for (const [time, isOffered] of [
    ["2026-12-30T21:30Z", false],
    ["2026-12-30T22:30Z", true],
  ] as const) {
    now(time);
    expect(nextPeriod(month("2026-12"))).toEqual(isOffered ? month("2027-01") : undefined);
    expect(nextPeriod(year("2026"))).toEqual(isOffered ? year("2027") : undefined);
  }
});

test("switching keeps the year, and leads to its current or last month", () => {
  expect(toYear(month("2025-03"))).toEqual(year("2025"));
  expect(toMonth(month("2025-03"))).toEqual(month("2025-03"));
  expect(toMonth(year("2025"))).toEqual(month("2025-12"));
  now("2026-10-05T12:00Z");
  expect(toMonth(year("2026"))).toEqual(month("2026-10"));
});
