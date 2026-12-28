import type { IncomingMessage, ServerResponse } from "node:http";
import { startTransition, useSyncExternalStore } from "react";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import AnalysisPage from "@/app/(app)/analysis/page";
import TablePage from "@/app/(app)/analysis/table/page";
import type { KindParams } from "@/categories/kind";
import type { FilterParams } from "@/entries/filters";
import type { PeriodParams } from "@/entries/period";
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
  // Like the real one, it follows history.replaceState.
  useSearchParams: () => {
    const search = useSyncExternalStore(
      (onChange) => {
        const spy = vi
          .spyOn(window.history, "replaceState")
          .mockImplementation((...args) => {
            History.prototype.replaceState.apply(window.history, args);
            onChange();
          });
        return () => spy.mockRestore();
      },
      () => window.location.search,
    );
    return new URLSearchParams(search);
  },
}));

const SESSION = {
  user: { id: "2", username: "alex", displayName: "Alex" },
  passwordChangeRequired: false,
  household: { id: "9", name: "Our home", baseCurrency: "EUR", role: "MEMBER" },
};
type YearSum = { year: number; amount: string; months: { month: string; amount: string }[] };
type KindYears = {
  total: string;
  years: YearSum[];
  categories: { category?: { id: string; name: string }; amount: string; years: YearSum[] }[];
};
const NO_YEARS: KindYears = { total: "0.00", years: [], categories: [] };
type KindSummary = { total: string; count: number; byCategory: unknown[]; overTime: unknown[] };
const NOTHING: KindSummary = { total: "0.00", count: 0, byCategory: [], overTime: [] };
const DECEMBER = "from=2026-12-01&to=2026-12-31&interval=DAY";

const HOUSING = "00000000-0000-7000-8000-0000000000c1";
const GROCERIES = "00000000-0000-7000-8000-0000000000c2";
const BOATS = "00000000-0000-7000-8000-0000000000c3";
const SALARY = "00000000-0000-7000-8000-0000000000c4";
const SAM = "00000000-0000-7000-8000-000000000001";
const ALEX = "00000000-0000-7000-8000-000000000002";

const CATEGORIES = [
  { id: BOATS, kind: "SPENDING", name: "Boats", archived: true },
  { id: GROCERIES, kind: "SPENDING", name: "Groceries", archived: false },
  { id: HOUSING, kind: "SPENDING", name: "Housing", archived: false },
  { id: SALARY, kind: "INCOME", name: "Salary", archived: false },
];
const MEMBERS = [
  { userId: SAM, displayName: "Sam", username: "sam", role: "OWNER", active: false },
  { userId: ALEX, displayName: "Alex", username: "alex", role: "MEMBER", active: true },
];

/** The spendings, by the range, filters and interval they are for. */
let summaries: Record<string, KindSummary>;
/** The income, by the same. There is none where only the spendings are set. */
let incomes: Record<string, KindSummary>;
/** The spendings of all years, by the filters they are for. */
let byMonth: Record<string, KindYears>;
/** The income of all years, by the same. There is none where only the spendings are set. */
let incomeByMonth: Record<string, KindYears>;
/** Why the backend refuses every range, if it does. */
let refusal: string | undefined;
let isSignedIn: boolean;

beforeEach(async () => {
  vi.stubEnv("TZ", "Europe/Kyiv");
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T22:30Z") });
  summaries = {};
  incomes = {};
  byMonth = {};
  incomeByMonth = {};
  refusal = undefined;
  isSignedIn = true;
  await startBackend((request: IncomingMessage, response: ServerResponse) => {
    const range = request.url?.match(
      /^\/api\/v1\/households\/9\/entries\/summary\?(.*&interval=.*)$/,
    )?.[1];
    const ofTable = request.url?.match(
      /^\/api\/v1\/households\/9\/entries\/by-month(.*)$/,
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
        ? byMonthOf(ofTable)
        : summaryOf(range ?? "");
    response.writeHead(answer ? 200 : isSignedIn ? 404 : 401, {
      "Content-Type": answer ? "application/json" : "application/problem+json",
    });
    response.end(JSON.stringify(answer ?? {}));
  });
});

/** As the backend answers. The difference is invented, to prove that the app doesn't calculate it. */
function summaryOf(range: string) {
  if (!summaries[range] && !incomes[range]) {
    return undefined;
  }
  const [spendings, income] = [summaries[range] ?? NOTHING, incomes[range] ?? NOTHING];
  return { count: spendings.count + income.count, difference: "-77.00", income, spendings };
}

/** As the backend answers, with every year and month of either kind in the difference, which is invented too. */
function byMonthOf(filters: string) {
  const spendings = byMonth[filters];
  if (!spendings) {
    return undefined;
  }
  const income = incomeByMonth[filters] ?? NO_YEARS;
  const all = [...income.years, ...spendings.years];
  const years = [...new Set(all.map(({ year }) => year))].sort().map((year) => ({
    year,
    amount: "-7.00",
    months: all
      .filter((sum) => sum.year === year)
      .flatMap(({ months }) => months)
      .map(({ month }) => ({ month, amount: "-0.70" })),
  }));
  return { difference: { total: "-77.00", years }, income, spendings };
}

afterEach(async () => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  push.mockReset();
  replace.mockReset();
  await stopBackend();
});

function analysis(params: PeriodParams & KindParams & FilterParams) {
  return () => AnalysisPage({ searchParams: Promise.resolve(params) });
}

/** The open years are only read in the browser. */
function table(params: FilterParams, openYears = "") {
  window.history.replaceState(null, "", `/analysis/table${openYears}`);
  return () => TablePage({ searchParams: Promise.resolve(params) });
}

/** What the table shows in its first row. */
function columns() {
  return screen
    .getAllByRole("columnheader")
    .map((header) => header.textContent)
    .slice(1);
}

/** The sums on top, with ordinary spaces. */
function totals() {
  return screen
    .getAllByRole("definition")
    .map((amount) =>
      `${amount.previousSibling?.textContent} ${amount.textContent}`.replace(/\s/g, " "),
    );
}

/** Where a sum leads, by its name for screen readers, with ordinary spaces. */
function targetOf(name: string) {
  return screen
    .getByRole("link", { name: (text) => text.replace(/\s/g, " ") === name })
    .getAttribute("href");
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
      // More refunds than spendings.
      { category: { id: "c2", name: "Travel" }, amount: "-480.00" },
    ],
    overTime: [
      { start: "2026-12-01", amount: "999999999000.00" },
      { start: "2026-12-02", amount: "999.99" },
      { start: "2026-12-03", amount: "0.00" },
    ],
  };
  await renderPage(analysis({ month: "2026-12" }));
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("December 2026");
  expect(totals()).toEqual(["Income €0.00", "Spendings €999,999,999,999.99", "Difference -€77.00"]);
  expect(screen.getByText("22 entries")).toBeDefined();
  expect(categories()).toEqual([
    "Housing€999,999,999,000.0087.5%",
    "No category€999.9912.5%",
    "Travel-€480.00",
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
    "/entries?month=2026-12&kind=spending&category=c1",
    "/entries?month=2026-12&kind=spending&category=none",
    "/entries?month=2026-12&kind=spending&category=c2",
  ]);
  // January starts later than tomorrow.
  expect(targets()).toEqual({
    Overview: "/analysis?month=2026-12",
    Table: "/analysis/table",
    Month: "/analysis?month=2026-12",
    Year: "/analysis?year=2026",
    Custom: "/analysis?from=2026-12-01&to=2026-12-31",
    "Previous month": "/analysis?month=2026-11",
    Spendings: "/analysis?month=2026-12",
    Income: "/analysis?month=2026-12&kind=income",
  });
  cleanup();

  await renderPage(analysis({ month: "2026-12" }), "uk");
  expect(screen.getByText("22 записи")).toBeDefined();
  expect(categories()[1]).toBe("Без категорії999,99 EUR12,5%");
  expect(rows().slice(0, 2)).toEqual([
    ["Дата", "Сума"],
    ["вт, 1 грудня", "999 999 999 000,00 EUR"],
  ]);
});

test("a year without entries says so and can still be changed", async () => {
  summaries["from=2025-01-01&to=2025-12-31&interval=MONTH"] = NOTHING;
  await renderPage(analysis({ year: "2025" }));
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("2025");
  expect(screen.getByText("No entries in this year.")).toBeDefined();
  expect(screen.queryByRole("list")).toBeNull();
  expect(targets()).toEqual({
    Overview: "/analysis?year=2025",
    Table: "/analysis/table",
    Month: "/analysis?month=2025-12",
    Year: "/analysis?year=2025",
    Custom: "/analysis?from=2025-01-01&to=2025-12-31",
    "Previous year": "/analysis?year=2024",
    "Next year": "/analysis?year=2026",
    Spendings: "/analysis?year=2025",
    Income: "/analysis?year=2025&kind=income",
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
    Spendings: "/analysis?from=2016-05-20&to=2026-03-10",
    Income: "/analysis?from=2016-05-20&to=2026-03-10&kind=income",
  });
  cleanup();

  summaries["from=2016-05-20&to=2026-03-10&interval=YEAR"] = NOTHING;
  await renderPage(analysis({ from: "2016-05-20", to: "2026-03-10" }), "uk");
  expect(dates("Від", "До")).toEqual(["2016-05-20", "2026-03-10"]);
  expect(screen.getByRole("button", { name: "Показати" })).toBeDefined();
  expect(screen.getByText("За цей період записів немає.")).toBeDefined();
});

test("filters in the address apply to the total, and stay with every link and other dates", async () => {
  summaries[
    `from=2026-03-01&to=2026-03-10&kind=SPENDING&categoryId=${HOUSING}&withoutCategory=true&memberId=${SAM}&interval=DAY`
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
    `/entries?from=2026-03-01&to=2026-03-10&kind=spending&category=${HOUSING}&member=${SAM}`,
  ]);
  const filters = `category=${HOUSING}&category=none&member=${SAM}`;
  expect(targets()).toEqual({
    Overview: `/analysis?from=2026-03-01&to=2026-03-10&${filters}`,
    Table: `/analysis/table?${filters}`,
    Month: `/analysis?month=2026-03&${filters}`,
    Year: `/analysis?year=2026&${filters}`,
    Custom: `/analysis?from=2026-03-01&to=2026-03-10&${filters}`,
    "Remove filters": "/analysis?from=2026-03-01&to=2026-03-10",
    Spendings: `/analysis?from=2026-03-01&to=2026-03-10&${filters}`,
    // Its categories are others.
    Income: `/analysis?from=2026-03-01&to=2026-03-10&kind=income&member=${SAM}`,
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

test("income shows its own categories and filters, and keeps the kind in every address", async () => {
  const salary = {
    category: { id: SALARY, name: "Salary" }, amount: "3100.00", share: "100.0",
  };
  summaries[DECEMBER] = { ...NOTHING, total: "-20.00", count: 1 };
  incomes[DECEMBER] = { ...NOTHING, total: "3100.00", count: 2, byCategory: [salary] };
  await renderPage(analysis({ month: "2026-12", kind: "income" }));
  expect(totals()).toEqual(["Income €3,100.00", "Spendings -€20.00", "Difference -€77.00"]);
  expect(screen.getByText("3 entries")).toBeDefined();
  expect(categories()).toEqual(["Salary€3,100.00100.0%"]);
  expect(categoryTargets()).toEqual([`/entries?month=2026-12&kind=income&category=${SALARY}`]);
  expect(choices("Category")).toEqual(["Salary", "No category"]);
  expect(targets()).toMatchObject({
    Overview: "/analysis?month=2026-12&kind=income",
    Table: "/analysis/table",
    Year: "/analysis?year=2026&kind=income",
    "Previous month": "/analysis?month=2026-11&kind=income",
  });
  tap("Salary");
  tap("Clear");
  expect(replace.mock.calls.map(([path]) => path)).toEqual([
    `/analysis?month=2026-12&kind=income&category=${SALARY}`,
    "/analysis?month=2026-12&kind=income",
  ]);
  cleanup();

  // Asks only for the income, because entries without a category can be of both kinds.
  incomes[DECEMBER.replace("&interval", "&kind=INCOME&withoutCategory=true&interval")] = {
    ...NOTHING, total: "5.00", count: 1,
  };
  await renderPage(analysis({ month: "2026-12", kind: "income", category: "none" }));
  expect(totals()).toEqual(["Income €5.00"]);
  // The table shows both kinds.
  expect(targets()).toMatchObject({ Table: "/analysis/table?category=none" });
});

test("a period with entries of only the other kind says so, and the kind can still be changed", async () => {
  summaries[DECEMBER] = { ...NOTHING, total: "5.00", count: 1 };
  await renderPage(analysis({ month: "2026-12", kind: "income" }));
  expect(screen.getByText("No income in this month.")).toBeDefined();
  expect(screen.queryByRole("table")).toBeNull();
  expect(targets()).toMatchObject({ Spendings: "/analysis?month=2026-12&kind=spending" });
  cleanup();

  summaries = {};
  incomes[DECEMBER] = { ...NOTHING, total: "5.00", count: 1 };
  await renderPage(analysis({ month: "2026-12" }), "uk");
  expect(screen.getByText("У цьому місяці витрат немає.")).toBeDefined();
});

test("the dialog starts with the filters of the address and puts the new choice there", async () => {
  const unknown = "00000000-0000-7000-8000-0000000000ff";
  summaries[
    `from=2025-01-01&to=2025-12-31&kind=SPENDING&categoryId=${HOUSING}&categoryId=${unknown}&interval=MONTH`
  ] = NOTHING;
  await renderPage(analysis({ year: "2025", category: [HOUSING, unknown] }));
  expect(screen.getByText("No entries in this year.")).toBeDefined();
  tap("Filters");
  // Archived categories and inactive members come last.
  expect(choices("Category")).toEqual(["Groceries", "✓ Housing", "No category", "Boats"]);
  expect(choices("Member")).toEqual(["Alex", "Sam"]);

  tap("Boats");
  tap("No category");
  tap("Sam");
  tap("Alex");
  tap("Housing");
  tap("Apply");
  // In the order on offer, and without the category that the dialog can't show.
  expect(push.mock.lastCall?.slice(0, 1)).toEqual([
    `/analysis?year=2025&category=none&category=${BOATS}&member=${ALEX}&member=${SAM}`,
  ]);

  // The page stays as it was here, so the dialog starts with its filters again.
  tap("Filters");
  expect(choices("Category")).toEqual(["Groceries", "✓ Housing", "No category", "Boats"]);
  tap("Clear");
  expect(choices("Category")).toEqual(["Groceries", "Housing", "No category", "Boats"]);
  tap("Apply");
  expect(push.mock.lastCall?.slice(0, 1)).toEqual(["/analysis?year=2025"]);
});

test("beside the results, each click puts the choice in the address at once", async () => {
  const unknown = "00000000-0000-7000-8000-0000000000ff";
  summaries[
    `from=2025-01-01&to=2025-12-31&kind=SPENDING&categoryId=${HOUSING}&categoryId=${unknown}&memberId=${SAM}&interval=MONTH`
  ] = NOTHING;
  await renderPage(
    analysis({ year: "2025", category: [HOUSING, unknown], member: SAM }),
  );
  expect(choices("Category")).toEqual(["Groceries", "✓ Housing", "No category", "Boats"]);
  expect(choices("Member")).toEqual(["Alex", "✓ Sam"]);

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

test("a filter whose results are still loading stays with every link and other dates", async () => {
  let answer = () => {};
  const results = new Promise<void>((resolve) => (answer = resolve));
  // Like the real one, it keeps the transition open until the results arrive.
  replace.mockImplementation(() => startTransition(() => results));
  summaries[DECEMBER] = {
    ...NOTHING,
    count: 1,
    byCategory: [
      { category: { id: HOUSING, name: "Housing" }, amount: "5.00", share: "100.0" },
    ],
  };
  await renderPage(analysis({ month: "2026-12" }));
  tap("Sam");
  await waitFor(() => expect(choices("Member")).toEqual(["Alex", "✓ Sam"]));
  expect(targets()).toEqual({
    Overview: `/analysis?month=2026-12&member=${SAM}`,
    Table: `/analysis/table?member=${SAM}`,
    Month: `/analysis?month=2026-12&member=${SAM}`,
    Year: `/analysis?year=2026&member=${SAM}`,
    Custom: `/analysis?from=2026-12-01&to=2026-12-31&member=${SAM}`,
    "Previous month": `/analysis?month=2026-11&member=${SAM}`,
    Spendings: `/analysis?month=2026-12&member=${SAM}`,
    Income: `/analysis?month=2026-12&kind=income&member=${SAM}`,
  });
  expect(categoryTargets()).toEqual([
    `/entries?month=2026-12&kind=spending&category=${HOUSING}&member=${SAM}`,
  ]);
  cleanup();

  summaries["from=2026-03-01&to=2026-03-10&interval=DAY"] = NOTHING;
  await renderPage(analysis({ from: "2026-03-01", to: "2026-03-10" }));
  fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-03-09" } });
  tap("Sam");
  await waitFor(() => expect(choices("Member")).toEqual(["Alex", "✓ Sam"]));
  const form = new FormData(document.querySelector("form") ?? undefined);
  expect([...form]).toEqual([
    ["from", "2026-03-01"],
    ["to", "2026-03-09"],
    ["member", SAM],
  ]);
  cleanup();

  byMonth[""] = TWO_YEARS;
  await renderPage(table({}));
  tap("Sam");
  await waitFor(() => expect(choices("Member")).toEqual(["Alex", "✓ Sam"]));
  expect(targetOf("Spendings, Housing, 2025: 30.00")).toBe(
    `/entries?year=2025&kind=spending&category=${HOUSING}&member=${SAM}`,
  );
  expect(targetOf("Spendings, Total, 2026: 5.00")).toBe(
    `/entries?year=2026&kind=spending&member=${SAM}`,
  );
  answer();
});

test("a range the backend refuses shows the reason and keeps the dates", async () => {
  refusal = "The end of the range must not be before its start.";
  await renderPage(analysis({ from: "2026-12-20", to: "2026-12-10" }));
  expect(screen.getByRole("alert").textContent).toBe(refusal);
  expect(dates("From", "To")).toEqual(["2026-12-20", "2026-12-10"]);
  expect(screen.queryByText("No entries in this period.")).toBeNull();
});

test("without a valid period, the current month opens", async () => {
  for (const params of [{}, { month: "2026-13" }]) {
    await expect(analysis(params)()).rejects.toThrow(
      "Redirect to /analysis?month=2026-12",
    );
  }
});

test("the table has a column for every year up to the current one, and leaves cells without entries empty", async () => {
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
  await renderPage(table({}, "?open=none"));
  expect(screen.getByText("Amounts in EUR")).toBeDefined();
  expect(rows()).toEqual([
    ["Category", "2023", "2024", "2025", "2026", "Total"],
    ["Spendings"],
    ["Housing", "999,999,999,000.00", "", "", "", "999,999,999,000.00"],
    ["No category", "", "", "999.99", "", "999.99"],
    ["Boats", "", "", "0.00", "", "0.00"],
    ["Total", "999,999,999,000.00", "", "999.99", "", "999,999,999,999.99"],
  ]);
  cleanup();

  // An entry dated tomorrow, on the last day of the year.
  byMonth[""] = {
    total: "5.00",
    years: [{ year: 2027, amount: "5.00", months: [] }],
    categories: [{ amount: "5.00", years: [{ year: 2027, amount: "5.00", months: [] }] }],
  };
  await renderPage(table({}, "?open=none"), "uk");
  expect(screen.getByText("Суми в EUR")).toBeDefined();
  expect(rows()).toEqual([
    ["Категорія", "2027", "Усього"],
    ["Витрати"],
    ["Без категорії", "5,00", "5,00"],
    ["Усього", "5,00", "5,00"],
  ]);
});

/** The header has the short name for the eye and the full one for screen readers. */
const MONTHS_OF_2026 = [
  "JanJanuary 2026", "FebFebruary 2026", "MarMarch 2026", "AprApril 2026",
  "MayMay 2026", "JunJune 2026", "JulJuly 2026", "AugAugust 2026",
  "SeptSeptember 2026", "OctOctober 2026", "NovNovember 2026", "DecDecember 2026",
];

/** Each category has entries in one of two years. */
const TWO_YEARS = {
  total: "35.00",
  years: [
    { year: 2025, amount: "30.00", months: [{ month: "2025-07", amount: "30.00" }] },
    { year: 2026, amount: "5.00", months: [{ month: "2026-02", amount: "5.00" }] },
  ],
  categories: [
    {
      category: { id: HOUSING, name: "Housing" },
      amount: "30.00",
      years: [
        { year: 2025, amount: "30.00", months: [{ month: "2025-07", amount: "30.00" }] },
      ],
    },
    {
      amount: "5.00",
      years: [
        { year: 2026, amount: "5.00", months: [{ month: "2026-02", amount: "5.00" }] },
      ],
    },
  ],
};

test("a click on a year opens its months instead of those of another, or closes them, and only changes the address", async () => {
  byMonth[""] = TWO_YEARS;
  await renderPage(table({}));
  expect(columns()).toEqual(["2025", "2026", ...MONTHS_OF_2026, "Total"]);
  expect(rows()[3]).toEqual([
    "No category", "", "5.00", "", "5.00", ...Array(10).fill(""), "5.00",
  ]);
  const isOpen = (year: string) =>
    screen.getByRole("button", { name: year }).getAttribute("aria-expanded");
  expect([isOpen("2025"), isOpen("2026")]).toEqual(["false", "true"]);

  tap("2025");
  await waitFor(() =>
    expect([isOpen("2025"), isOpen("2026")]).toEqual(["true", "false"]),
  );
  expect(columns()).toHaveLength(15);
  expect(columns()[14]).toBe("Total");
  expect(columns()[13]).toBe("2026");
  expect(window.location.search).toBe("?open=2025");
  expect(rows().map(([name]) => name)).toEqual([
    "Category", "Spendings", "Housing", "No category", "Total",
  ]);
  tap("2025");
  await waitFor(() => expect(columns()).toEqual(["2025", "2026", "Total"]));
  expect(window.location.search).toBe("?open=none");
  expect([push.mock.calls, replace.mock.calls]).toEqual([[], []]);
});

test("invalid years in the address are ignored, the first valid one counts, and one without a column stays in it", async () => {
  byMonth[""] = TWO_YEARS;
  for (const [address, count] of [
    ["?open=1999&open=abc&open=", 15],
    ["?open=none&open=2025&open=2026&open=x", 15],
  ] as const) {
    await renderPage(table({}, address));
    expect(columns(), address).toHaveLength(count);
    cleanup();
  }
  await renderPage(table({}, "?open=2001"));
  expect(columns()).toHaveLength(3);
  expect(window.location.search).toBe("?open=2001");
  tap("2025");
  await waitFor(() => expect(columns()).toHaveLength(15));
  expect(window.location.search).toBe("?open=2025");
});

/** Only from 2024, before all spendings, and more was paid back than received in February 2026. */
const INCOME_OF_TWO_YEARS = {
  total: "95.00",
  years: [
    { year: 2024, amount: "100.00", months: [{ month: "2024-01", amount: "100.00" }] },
    { year: 2026, amount: "-5.00", months: [{ month: "2026-02", amount: "-5.00" }] },
  ],
  categories: [
    {
      category: { id: SALARY, name: "Salary" },
      amount: "95.00",
      years: [
        { year: 2024, amount: "100.00", months: [{ month: "2024-01", amount: "100.00" }] },
        { year: 2026, amount: "-5.00", months: [{ month: "2026-02", amount: "-5.00" }] },
      ],
    },
  ],
};

test("the table has income, spendings and their difference, which is hidden with a chosen category or only one kind", async () => {
  byMonth[""] = TWO_YEARS;
  incomeByMonth[""] = INCOME_OF_TWO_YEARS;
  await renderPage(table({}, "?open=none"));
  expect(rows()).toEqual([
    ["Category", "2024", "2025", "2026", "Total"],
    ["Income"],
    ["Salary", "100.00", "", "-5.00", "95.00"],
    ["Total", "100.00", "", "-5.00", "95.00"],
    ["Spendings"],
    ["Housing", "", "30.00", "", "30.00"],
    ["No category", "", "", "5.00", "5.00"],
    ["Total", "", "30.00", "5.00", "35.00"],
    ["Difference", "-7.00", "-7.00", "-7.00", "-77.00"],
  ]);
  expect(
    screen.getAllByRole("rowheader").filter((header) => header.getAttribute("scope") === "rowgroup")
      .map((header) => header.textContent),
  ).toEqual(["Income", "Spendings"]);
  cleanup();

  const chosen = `?categoryId=${SALARY}&categoryId=${HOUSING}`;
  byMonth[chosen] = TWO_YEARS;
  incomeByMonth[chosen] = INCOME_OF_TWO_YEARS;
  await renderPage(table({ category: [SALARY, HOUSING] }));
  const names = () => rows().map(([name]) => name);
  expect(names()).toEqual([
    "Category", "Income", "Salary", "Total", "Spendings", "Housing", "No category", "Total",
  ]);
  cleanup();

  byMonth[`?memberId=${SAM}`] = NO_YEARS;
  incomeByMonth[`?memberId=${SAM}`] = INCOME_OF_TWO_YEARS;
  await renderPage(table({ member: SAM }));
  expect(names()).toEqual(["Category", "Income", "Salary", "Total"]);
});

test("a sum leads to its entries with their kind, also with the filters of the table", async () => {
  byMonth[""] = TWO_YEARS;
  incomeByMonth[""] = INCOME_OF_TWO_YEARS;
  await renderPage(table({}));
  expect(targetOf("Spendings, Housing, 2025: 30.00")).toBe(
    `/entries?year=2025&kind=spending&category=${HOUSING}`,
  );
  expect(targetOf("Spendings, No category, February 2026: 5.00")).toBe(
    "/entries?month=2026-02&kind=spending&category=none",
  );
  expect(targetOf("Income, Salary, February 2026: -5.00")).toBe(
    `/entries?month=2026-02&kind=income&category=${SALARY}`,
  );
  expect(targetOf("Income, Total, 2026: -5.00")).toBe("/entries?year=2026&kind=income");
  expect(targetOf("Difference, February 2026: -0.70")).toBe("/entries?month=2026-02");
  expect(targetOf("Difference, 1 Jan 2024 – 31 Dec 2026: -77.00")).toBe(
    "/entries?from=2024-01-01&to=2026-12-31",
  );
  cleanup();

  byMonth[`?categoryId=${HOUSING}&withoutCategory=true&memberId=${SAM}`] = TWO_YEARS;
  await renderPage(table({ category: [HOUSING, "none"], member: SAM }));
  expect(targetOf("Spendings, Housing, 1 Jan 2025 – 31 Dec 2026: 30.00")).toBe(
    `/entries?from=2025-01-01&to=2026-12-31&kind=spending&category=${HOUSING}&member=${SAM}`,
  );
  expect(targetOf("Spendings, Total, February 2026: 5.00")).toBe(
    `/entries?month=2026-02&kind=spending&category=${HOUSING}&category=none&member=${SAM}`,
  );
});

test("the table offers the categories of both kinds, and the overview gets those of one kind", async () => {
  byMonth[`?memberId=${SAM}`] = TWO_YEARS;
  await renderPage(table({ member: SAM }));
  const panel = screen.getByRole("complementary", { name: "Filters" });
  expect(
    ["Income", "Spendings", "No category"].map((name) =>
      within(within(panel).getByRole("group", { name })).getAllByRole("button")
        .map((button) => button.textContent),
    ),
  ).toEqual([["Salary"], ["Groceries", "Housing", "Boats"], ["No category"]]);
  cleanup();

  for (const [category, query, target] of [
    [[SALARY, "none"], `categoryId=${SALARY}&withoutCategory=true`, `&kind=income&category=${SALARY}&category=none`],
    [[HOUSING], `categoryId=${HOUSING}`, `&category=${HOUSING}`],
    [[SALARY, HOUSING], `categoryId=${SALARY}&categoryId=${HOUSING}`, ""],
  ] as const) {
    byMonth[`?${query}&memberId=${SAM}`] = TWO_YEARS;
    await renderPage(table({ category: [...category], member: SAM }));
    expect(targets().Overview).toBe(`/analysis?month=2026-12${target}&member=${SAM}`);
    cleanup();
  }

  // A click keeps the chosen categories of the other groups.
  await renderPage(table({ category: [SALARY, HOUSING], member: SAM }));
  tap("No category");
  expect(replace.mock.lastCall?.[0]).toBe(
    `/analysis/table?category=${SALARY}&category=${HOUSING}&category=none&member=${SAM}`,
  );
});

test("the filters of the table stay in the other view, and can be changed when nothing matches", async () => {
  byMonth[`?categoryId=${HOUSING}&withoutCategory=true&memberId=${SAM}`] = {
    total: "0.00",
    years: [],
    categories: [],
  };
  await renderPage(
    table({ category: [HOUSING, "none"], member: SAM }, "?open=2025"),
  );
  expect(screen.getByText("No entries.")).toBeDefined();
  expect(screen.queryByRole("table")).toBeNull();
  const filters = `category=${HOUSING}&category=none&member=${SAM}`;
  expect(targets()).toEqual({
    Overview: `/analysis?month=2026-12&${filters}`,
    Table: `/analysis/table?open=2025&${filters}`,
    "Remove filters": "/analysis/table?open=2025",
  });

  tap("Groceries");
  tap("Clear");
  expect(replace.mock.calls.map(([path]) => path)).toEqual([
    `/analysis/table?open=2025&category=${GROCERIES}&${filters}`,
    "/analysis/table?open=2025",
  ]);
  tap("Filters");
  tap("Sam");
  tap("Apply");
  expect(push.mock.lastCall?.slice(0, 1)).toEqual([
    `/analysis/table?open=2025&category=${HOUSING}&category=none`,
  ]);
});

test("the analysis is only for people who have signed in", async () => {
  isSignedIn = false;
  await expect(table({})()).rejects.toThrow("Redirect to /sign-in");
  await expect(analysis({ month: "2026-12" })()).rejects.toThrow(
    "Redirect to /sign-in",
  );
});
