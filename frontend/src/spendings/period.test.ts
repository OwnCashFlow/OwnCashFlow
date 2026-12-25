import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  intervalOf,
  nextPeriod,
  periodIn,
  previousPeriod,
  rangeOf,
  toCustom,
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
const custom = (from: string, to: string): Period => ({ unit: "custom", from, to });

test("only a month or year since 2000 is a period", () => {
  expect(periodIn({ month: "2026-12" })).toEqual(month("2026-12"));
  expect(periodIn({ year: "2000" })).toEqual(year("2000"));
  for (const invalid of [undefined, "", "1999", "2026-1", "20260", ["2026"]]) {
    expect(periodIn({ month: invalid, year: invalid })).toBeUndefined();
  }
});

test("a range can be any two dates that exist", () => {
  // The backend refuses the second one, and explains why.
  for (const [from, to] of [
    ["2000-01-01", "2099-12-31"],
    ["2024-02-29", "0026-01-01"],
  ]) {
    expect(periodIn({ from, to })).toEqual(custom(from, to));
  }
  for (const invalid of [
    undefined,
    "",
    "2026-02-30",
    "2026-13-01",
    "2026-1-1",
    "12026-01-01",
    "2026-12-20T00:00",
    ["2026-12-20"],
  ]) {
    expect(periodIn({ from: invalid, to: "2026-12-31" })).toBeUndefined();
    expect(periodIn({ from: "2026-12-01", to: invalid })).toBeUndefined();
  }
});

test("a period has a first and last day", () => {
  expect(rangeOf(month("2024-02"))).toEqual({ from: "2024-02-01", to: "2024-02-29" });
  expect(rangeOf(year("2026"))).toEqual({ from: "2026-01-01", to: "2026-12-31" });
});

test("a column is a day up to 62 days, a month up to three years, and otherwise a year", () => {
  for (const [period, interval] of [
    [month("2026-12"), "DAY"],
    [custom("2026-07-01", "2026-08-31"), "DAY"],
    [custom("2026-07-01", "2026-09-01"), "MONTH"],
    [year("2026"), "MONTH"],
    [custom("2023-12-25", "2026-12-24"), "MONTH"],
    [custom("2023-12-25", "2026-12-25"), "YEAR"],
    // No 29 February three years later.
    [custom("2024-02-29", "2027-02-28"), "MONTH"],
    [custom("2024-02-29", "2027-03-01"), "YEAR"],
    // The backend refuses them, so any interval will do.
    [custom("2026-12-20", "2026-12-10"), "DAY"],
    [custom("9999-12-31", "9999-12-31"), "YEAR"],
  ] as const) {
    expect(intervalOf(period)).toBe(interval);
  }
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

test("a range has no arrows, and its last day decides where switching leads", () => {
  const trip = custom("2025-12-28", "2026-01-05");
  expect(previousPeriod(trip)).toBeUndefined();
  expect(nextPeriod(trip)).toBeUndefined();
  expect(toYear(trip)).toEqual(year("2026"));
  // Not the current month, although it is the current year.
  expect(toMonth(trip)).toEqual(month("2026-01"));
  // The backend refuses these ranges.
  for (const to of ["0026-12-10", "2100-01-01"]) {
    expect(toYear(custom("2025-12-28", to))).toEqual(year("2026"));
    expect(toMonth(custom("2025-12-28", to))).toEqual(month("2026-12"));
  }
  expect(toCustom(trip)).toEqual(trip);
  expect(toCustom(month("2026-11"))).toEqual(custom("2026-11-01", "2026-11-30"));
});

test("switching keeps the year, and leads to its current or last month", () => {
  expect(toYear(month("2025-03"))).toEqual(year("2025"));
  expect(toMonth(month("2025-03"))).toEqual(month("2025-03"));
  expect(toMonth(year("2025"))).toEqual(month("2025-12"));
  now("2026-10-05T12:00Z");
  expect(toMonth(year("2026"))).toEqual(month("2026-10"));
});
