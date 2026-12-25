import type { IncomingMessage, ServerResponse } from "node:http";
import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import AnalysisPage from "@/app/(app)/analysis/page";
import { startBackend, stopBackend } from "@/test/backend";
import { renderPage } from "@/test/render";

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: "a-session" }) }),
}));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`Redirect to ${path}`);
  },
}));

const SESSION = {
  user: { id: "2", username: "alex", displayName: "Alex" },
  passwordChangeRequired: false,
  household: { id: "9", name: "Our home", baseCurrency: "EUR", role: "MEMBER" },
};
const NOTHING = { total: "0.00", count: 0, byCategory: [], overTime: [] };
const DECEMBER = "from=2026-12-01&to=2026-12-31";

/** By the range they are for. */
let summaries: Record<string, unknown>;
let isSignedIn: boolean;

beforeEach(async () => {
  vi.stubEnv("TZ", "Europe/Kyiv");
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T22:30Z") });
  summaries = {};
  isSignedIn = true;
  await startBackend((request: IncomingMessage, response: ServerResponse) => {
    const range = request.url?.match(
      /^\/api\/v1\/households\/9\/spendings\/summary\?(.*)&interval=MONTH$/,
    )?.[1];
    const answer = !isSignedIn
      ? undefined
      : request.url === "/api/v1/session"
        ? SESSION
        : summaries[range ?? ""];
    response.writeHead(answer ? 200 : isSignedIn ? 404 : 401, {
      "Content-Type": answer ? "application/json" : "application/problem+json",
    });
    response.end(JSON.stringify(answer ?? {}));
  });
});

afterEach(async () => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  await stopBackend();
});

function analysis(params: { month?: string; year?: string }) {
  return () => AnalysisPage({ searchParams: Promise.resolve(params) });
}

/** The text of every category, with ordinary spaces instead of the ones that don't break. */
function categories() {
  return screen
    .getAllByRole("listitem")
    .map((item) => item.textContent.replace(/\s/g, " "));
}

/** Where the arrows and the choice of the unit lead, by their names. */
function targets() {
  return Object.fromEntries(
    [...document.querySelectorAll("a")].map((link) => [
      link.getAttribute("aria-label") ?? link.textContent,
      link.getAttribute("href"),
    ]),
  );
}

test("a month shows its total and the categories as the backend sorts them", async () => {
  summaries[DECEMBER] = {
    ...NOTHING,
    total: "999999999999.99",
    count: 22,
    byCategory: [
      { category: { id: "c1", name: "Housing" }, amount: "999999999000.00", share: "87.5" },
      { amount: "999.99", share: "12.5" },
    ],
  };
  await renderPage(analysis({ month: "2026-12" }));
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("December 2026");
  expect(screen.getByText("€999,999,999,999.99")).toBeDefined();
  expect(screen.getByText("22 spendings")).toBeDefined();
  expect(categories()).toEqual([
    "Housing€999,999,999,000.0087.5%",
    "No category€999.9912.5%",
  ]);
  const bars = document.querySelectorAll<HTMLElement>("[aria-hidden] > div");
  expect([...bars].map((bar) => bar.style.width)).toEqual(["87.5%", "12.5%"]);
  expect(
    screen.getByRole("button", { name: "Month" }).getAttribute("aria-pressed"),
  ).toBe("true");
  // January starts later than tomorrow.
  expect(targets()).toEqual({
    Month: "/analysis?month=2026-12",
    Year: "/analysis?year=2026",
    "Previous month": "/analysis?month=2026-11",
  });
  cleanup();

  await renderPage(analysis({ month: "2026-12" }), "uk");
  expect(screen.getByText("22 витрати")).toBeDefined();
  expect(categories()[1]).toBe("Без категорії999,99 EUR12,5%");
});

test("a year without spendings says so and can still be changed", async () => {
  summaries["from=2025-01-01&to=2025-12-31"] = NOTHING;
  await renderPage(analysis({ year: "2025" }));
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("2025");
  expect(screen.getByText("No spendings in this year.")).toBeDefined();
  expect(screen.queryByRole("list")).toBeNull();
  expect(targets()).toEqual({
    Month: "/analysis?month=2025-12",
    Year: "/analysis?year=2025",
    "Previous year": "/analysis?year=2024",
    "Next year": "/analysis?year=2026",
  });
});

test("without a valid period, the current month opens", async () => {
  for (const params of [{}, { month: "2026-13" }, { year: "1999" }]) {
    await expect(analysis(params)()).rejects.toThrow(
      "Redirect to /analysis?month=2026-12",
    );
  }
});

test("the analysis is only for people who have signed in", async () => {
  isSignedIn = false;
  await expect(analysis({ month: "2026-12" })()).rejects.toThrow(
    "Redirect to /sign-in",
  );
});
