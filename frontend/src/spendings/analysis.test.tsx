import type { IncomingMessage, ServerResponse } from "node:http";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import AnalysisPage from "@/app/(app)/analysis/page";
import TablePage from "@/app/(app)/analysis/table/page";
import type { FilterParams } from "@/spendings/filters";
import type { PeriodParams } from "@/spendings/period";
import { startBackend, stopBackend } from "@/test/backend";
import { renderPage } from "@/test/render";

const { push, replace } = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: "a-session" }) }),
}));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`Redirect to ${path}`);
  },
  useRouter: () => ({ push, replace }),
}));

const SESSION = {
  user: { id: "2", username: "alex", displayName: "Alex" },
  passwordChangeRequired: false,
  household: { id: "9", name: "Our home", baseCurrency: "EUR", role: "MEMBER" },
};
const NOTHING = { total: "0.00", count: 0, byCategory: [], overTime: [] };
const DECEMBER = "from=2026-12-01&to=2026-12-31&interval=DAY";

const HOUSING = "00000000-0000-7000-8000-0000000000c1";
const GROCERIES = "00000000-0000-7000-8000-0000000000c2";
const BOATS = "00000000-0000-7000-8000-0000000000c3";
const SAM = "00000000-0000-7000-8000-000000000001";
const ALEX = "00000000-0000-7000-8000-000000000002";

const CATEGORIES = [
  { id: BOATS, name: "Boats", archived: true },
  { id: GROCERIES, name: "Groceries", archived: false },
  { id: HOUSING, name: "Housing", archived: false },
];
const MEMBERS = [
  { userId: SAM, displayName: "Sam", username: "sam", role: "OWNER", active: false },
  { userId: ALEX, displayName: "Alex", username: "alex", role: "MEMBER", active: true },
];

/** By the range, filters and interval they are for. */
let summaries: Record<string, unknown>;
/** The sums of all years, by the filters they are for. */
let byMonth: Record<string, unknown>;
/** Why the backend refuses every range, if it does. */
let refusal: string | undefined;
let isSignedIn: boolean;

beforeEach(async () => {
  vi.stubEnv("TZ", "Europe/Kyiv");
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T22:30Z") });
  summaries = {};
  byMonth = {};
  refusal = undefined;
  isSignedIn = true;
  await startBackend((request: IncomingMessage, response: ServerResponse) => {
    const range = request.url?.match(
      /^\/api\/v1\/households\/9\/spendings\/summary\?(.*&interval=.*)$/,
    )?.[1];
    const ofTable = request.url?.match(
      /^\/api\/v1\/households\/9\/spendings\/by-month(.*)$/,
    )?.[1];
    if (range && refusal) {
      response.writeHead(400, { "Content-Type": "application/problem+json" });
      response.end(JSON.stringify({ status: 400, detail: refusal }));
      return;
    }
    const answer = !isSignedIn
      ? undefined
      : request.url === "/api/v1/session"
        ? SESSION
        : request.url === "/api/v1/households/9/categories"
        ? CATEGORIES
        : request.url === "/api/v1/households/9/members"
        ? MEMBERS
        : ofTable !== undefined
        ? byMonth[ofTable]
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
  push.mockClear();
  replace.mockClear();
  await stopBackend();
});

function analysis(params: PeriodParams & FilterParams) {
  return () => AnalysisPage({ searchParams: Promise.resolve(params) });
}

function table(params: FilterParams) {
  return () => TablePage({ searchParams: Promise.resolve(params) });
}

/** The text of every category, with ordinary spaces instead of the ones that don't break. */
function categories() {
  return screen
    .getAllByRole("listitem")
    .map((item) => item.textContent.replace(/\s/g, " "));
}

/** The rows of the table, with ordinary spaces. In the overview, it is the one for screen readers, because the test environment can't lay out the chart. */
function rows() {
  return screen
    .getAllByRole("row")
    .map((row) =>
      [...row.children].map((cell) => cell.textContent.replace(/\s/g, " ")),
    );
}

/** Where the categories lead. */
function categoryTargets() {
  return screen
    .getAllByRole("listitem")
    .map((item) => within(item).getByRole("link").getAttribute("href"));
}

/** Where the arrows, the choice of the unit and the removal of the filters lead, by their names. */
function targets() {
  return Object.fromEntries(
    [...document.querySelectorAll("a:not([role=listitem] a)")].map((link) => [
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
    overTime: [
      { start: "2026-12-01", amount: "999999999000.00" },
      { start: "2026-12-02", amount: "999.99" },
      { start: "2026-12-03", amount: "0.00" },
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
  expect(rows()).toEqual([
    ["Date", "Amount"],
    ["Tue 1 December", "€999,999,999,000.00"],
    ["Wed 2 December", "€999.99"],
    ["Thu 3 December", "€0.00"],
  ]);
  const bars = document.querySelectorAll<HTMLElement>("[role=listitem] [aria-hidden] > div");
  expect([...bars].map((bar) => bar.style.width)).toEqual(["87.5%", "12.5%"]);
  expect(
    screen.getByRole("button", { name: "Month" }).getAttribute("aria-pressed"),
  ).toBe("true");
  expect(categoryTargets()).toEqual([
    "/spendings?month=2026-12&category=c1",
    "/spendings?month=2026-12&category=none",
  ]);
  // January starts later than tomorrow.
  expect(targets()).toEqual({
    Overview: "/analysis?month=2026-12",
    Table: "/analysis/table",
    Month: "/analysis?month=2026-12",
    Year: "/analysis?year=2026",
    Custom: "/analysis?from=2026-12-01&to=2026-12-31",
    "Previous month": "/analysis?month=2026-11",
  });
  cleanup();

  await renderPage(analysis({ month: "2026-12" }), "uk");
  expect(screen.getByText("22 витрати")).toBeDefined();
  expect(categories()[1]).toBe("Без категорії999,99 EUR12,5%");
  expect(rows().slice(0, 2)).toEqual([
    ["Дата", "Сума"],
    ["вт, 1 грудня", "999 999 999 000,00 EUR"],
  ]);
});

test("a year without spendings says so and can still be changed", async () => {
  summaries["from=2025-01-01&to=2025-12-31&interval=MONTH"] = NOTHING;
  await renderPage(analysis({ year: "2025" }));
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("2025");
  expect(screen.getByText("No spendings in this year.")).toBeDefined();
  expect(screen.queryByRole("list")).toBeNull();
  expect(targets()).toEqual({
    Overview: "/analysis?year=2025",
    Table: "/analysis/table",
    Month: "/analysis?month=2025-12",
    Year: "/analysis?year=2025",
    Custom: "/analysis?from=2025-01-01&to=2025-12-31",
    "Previous year": "/analysis?year=2024",
    "Next year": "/analysis?year=2026",
  });
});

/** What the date fields show. */
function dates(from: string, to: string) {
  return [from, to].map(
    (label) => screen.getByLabelText<HTMLInputElement>(label).value,
  );
}

test("a range of any length shows its total below the two dates", async () => {
  summaries["from=2016-05-20&to=2026-03-10&interval=YEAR"] = {
    ...NOTHING,
    total: "620.00",
    count: 1,
    byCategory: [
      { category: { id: "c1", name: "Housing" }, amount: "620.00", share: "100.0" },
    ],
    overTime: [
      { start: "2016-05-20", amount: "0.00" },
      { start: "2017-01-01", amount: "620.00" },
    ],
  };
  await renderPage(analysis({ from: "2016-05-20", to: "2026-03-10" }));
  expect(dates("From", "To")).toEqual(["2016-05-20", "2026-03-10"]);
  expect(categories()).toEqual(["Housing€620.00100.0%"]);
  expect(rows().slice(1)).toEqual([["2016", "€0.00"], ["2017", "€620.00"]]);
  expect(targets()).toEqual({
    Overview: "/analysis?from=2016-05-20&to=2026-03-10",
    Table: "/analysis/table",
    Month: "/analysis?month=2026-03",
    Year: "/analysis?year=2026",
    Custom: "/analysis?from=2016-05-20&to=2026-03-10",
  });
  cleanup();

  summaries["from=2016-05-20&to=2026-03-10&interval=YEAR"] = NOTHING;
  await renderPage(analysis({ from: "2016-05-20", to: "2026-03-10" }), "uk");
  expect(dates("Від", "До")).toEqual(["2016-05-20", "2026-03-10"]);
  expect(screen.getByRole("button", { name: "Показати" })).toBeDefined();
  expect(screen.getByText("За цей період витрат немає.")).toBeDefined();
});

test("filters in the address apply to the total, and stay with every link and other dates", async () => {
  summaries[
    `from=2026-03-01&to=2026-03-10&categoryId=${HOUSING}&withoutCategory=true&paidBy=${SAM}&interval=DAY`
  ] = {
    ...NOTHING,
    total: "620.00",
    count: 1,
    byCategory: [
      { category: { id: HOUSING, name: "Housing" }, amount: "620.00", share: "100.0" },
    ],
  };
  await renderPage(
    analysis({
      from: "2026-03-01",
      to: "2026-03-10",
      category: [HOUSING, "none"],
      member: SAM,
    }),
  );
  expect(screen.getByText("Housing, No category · Sam")).toBeDefined();
  expect(categoryTargets()).toEqual([
    `/spendings?from=2026-03-01&to=2026-03-10&category=${HOUSING}&member=${SAM}`,
  ]);
  const filters = `category=${HOUSING}&category=none&member=${SAM}`;
  expect(targets()).toEqual({
    Overview: `/analysis?from=2026-03-01&to=2026-03-10&${filters}`,
    Table: `/analysis/table?${filters}`,
    Month: `/analysis?month=2026-03&${filters}`,
    Year: `/analysis?year=2026&${filters}`,
    Custom: `/analysis?from=2026-03-01&to=2026-03-10&${filters}`,
    "Remove filters": "/analysis?from=2026-03-01&to=2026-03-10",
  });
  const form = new FormData(document.querySelector("form") ?? undefined);
  expect([...form]).toEqual([
    ["from", "2026-03-01"],
    ["to", "2026-03-10"],
    ["category", HOUSING],
    ["category", "none"],
    ["member", SAM],
  ]);
});

/** The choices of a group in the panel or the open dialog, with a mark before those chosen. */
function choices(group: string) {
  return within(screen.getByRole("group", { name: group }))
    .getAllByRole("button")
    .map(
      (button) =>
        (button.getAttribute("aria-pressed") === "true" ? "✓ " : "") +
        button.textContent,
    );
}

function tap(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

test("the dialog starts with the filters of the address and puts the new choice there", async () => {
  const unknown = "00000000-0000-7000-8000-0000000000ff";
  summaries[
    `from=2025-01-01&to=2025-12-31&categoryId=${HOUSING}&categoryId=${unknown}&interval=MONTH`
  ] = NOTHING;
  await renderPage(analysis({ year: "2025", category: [HOUSING, unknown] }));
  expect(screen.getByText("No spendings in this year.")).toBeDefined();
  tap("Filters");
  // Archived categories and inactive members come last.
  expect(choices("Category")).toEqual(["Groceries", "✓ Housing", "No category", "Boats"]);
  expect(choices("Paid by")).toEqual(["Alex", "Sam"]);

  tap("Boats");
  tap("No category");
  tap("Sam");
  tap("Alex");
  tap("Housing");
  tap("Apply");
  // In the order on offer, and without the category that the dialog can't show.
  expect(push.mock.lastCall).toEqual([
    `/analysis?year=2025&category=none&category=${BOATS}&member=${ALEX}&member=${SAM}`,
  ]);

  // The page stays as it was here, so the dialog starts with its filters again.
  tap("Filters");
  expect(choices("Category")).toEqual(["Groceries", "✓ Housing", "No category", "Boats"]);
  tap("Clear");
  expect(choices("Category")).toEqual(["Groceries", "Housing", "No category", "Boats"]);
  tap("Apply");
  expect(push.mock.lastCall).toEqual(["/analysis?year=2025"]);
});

test("beside the results, each click puts the choice in the address at once", async () => {
  const unknown = "00000000-0000-7000-8000-0000000000ff";
  summaries[
    `from=2025-01-01&to=2025-12-31&categoryId=${HOUSING}&categoryId=${unknown}&paidBy=${SAM}&interval=MONTH`
  ] = NOTHING;
  await renderPage(
    analysis({ year: "2025", category: [HOUSING, unknown], member: SAM }),
  );
  expect(choices("Category")).toEqual(["Groceries", "✓ Housing", "No category", "Boats"]);
  expect(choices("Paid by")).toEqual(["Alex", "✓ Sam"]);

  // The page stays as it was here, so each click starts from its filters.
  tap("Groceries");
  tap("Sam");
  tap("Clear");
  expect(replace.mock.calls.map(([path]) => path)).toEqual([
    `/analysis?year=2025&category=${GROCERIES}&category=${HOUSING}&member=${SAM}`,
    `/analysis?year=2025&category=${HOUSING}`,
    "/analysis?year=2025",
  ]);
  expect(push).not.toHaveBeenCalled();
});

test("a range the backend refuses shows the reason and keeps the dates", async () => {
  refusal = "The end of the range must not be before its start.";
  await renderPage(analysis({ from: "2026-12-20", to: "2026-12-10" }));
  expect(screen.getByRole("alert").textContent).toBe(refusal);
  expect(dates("From", "To")).toEqual(["2026-12-20", "2026-12-10"]);
  expect(screen.queryByText("No spendings in this period.")).toBeNull();
});

test("without a valid period, the current month opens", async () => {
  for (const params of [{}, { month: "2026-13" }]) {
    await expect(analysis(params)()).rejects.toThrow(
      "Redirect to /analysis?month=2026-12",
    );
  }
});

test("the table has a column for every year up to the current one, and leaves cells without spendings empty", async () => {
  byMonth[""] = {
    total: "999999999999.99",
    years: [
      { year: 2023, amount: "999999999000.00", months: [] },
      { year: 2025, amount: "999.99", months: [] },
    ],
    categories: [
      {
        category: { id: HOUSING, name: "Housing" },
        amount: "999999999000.00",
        years: [{ year: 2023, amount: "999999999000.00", months: [] }],
      },
      { amount: "999.99", years: [{ year: 2025, amount: "999.99", months: [] }] },
      // Too little for one cent, so not the same as an empty cell.
      {
        category: { id: BOATS, name: "Boats" },
        amount: "0.00",
        years: [{ year: 2025, amount: "0.00", months: [] }],
      },
    ],
  };
  await renderPage(table({}));
  expect(screen.getByText("Amounts in EUR")).toBeDefined();
  expect(rows()).toEqual([
    ["Category", "2023", "2024", "2025", "2026", "Total"],
    ["Housing", "999,999,999,000.00", "", "", "", "999,999,999,000.00"],
    ["No category", "", "", "999.99", "", "999.99"],
    ["Boats", "", "", "0.00", "", "0.00"],
    ["Total", "999,999,999,000.00", "", "999.99", "", "999,999,999,999.99"],
  ]);
  expect(targets()).toEqual({
    Overview: "/analysis?month=2026-12",
    Table: "/analysis/table",
  });
  cleanup();

  // A spending dated tomorrow, on the last day of the year.
  byMonth[""] = {
    total: "5.00",
    years: [{ year: 2027, amount: "5.00", months: [] }],
    categories: [{ amount: "5.00", years: [{ year: 2027, amount: "5.00", months: [] }] }],
  };
  await renderPage(table({}), "uk");
  expect(screen.getByText("Суми в EUR")).toBeDefined();
  expect(rows()).toEqual([
    ["Категорія", "2027", "Усього"],
    ["Без категорії", "5,00", "5,00"],
    ["Усього", "5,00", "5,00"],
  ]);
});

test("the filters of the table stay in the other view, and can be changed when nothing matches", async () => {
  byMonth[`?categoryId=${HOUSING}&withoutCategory=true&paidBy=${SAM}`] = {
    total: "0.00",
    years: [],
    categories: [],
  };
  await renderPage(table({ category: [HOUSING, "none"], member: SAM }));
  expect(screen.getByText("No spendings.")).toBeDefined();
  expect(screen.queryByRole("table")).toBeNull();
  const filters = `category=${HOUSING}&category=none&member=${SAM}`;
  expect(targets()).toEqual({
    Overview: `/analysis?month=2026-12&${filters}`,
    Table: `/analysis/table?${filters}`,
    "Remove filters": "/analysis/table",
  });

  tap("Groceries");
  tap("Clear");
  expect(replace.mock.calls.map(([path]) => path)).toEqual([
    `/analysis/table?category=${GROCERIES}&${filters}`,
    "/analysis/table",
  ]);
  tap("Filters");
  tap("Sam");
  tap("Apply");
  expect(push.mock.lastCall).toEqual([
    `/analysis/table?category=${HOUSING}&category=none`,
  ]);
});

test("the analysis is only for people who have signed in", async () => {
  isSignedIn = false;
  await expect(table({})()).rejects.toThrow("Redirect to /sign-in");
  await expect(analysis({ month: "2026-12" })()).rejects.toThrow(
    "Redirect to /sign-in",
  );
});
