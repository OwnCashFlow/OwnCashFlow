import type { IncomingMessage, ServerResponse } from "node:http";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { startTransition } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import HomePage from "@/app/(app)/page";
import EntriesPage from "@/app/(app)/entries/page";
import EditEntryPage from "@/app/(app)/entries/[id]/page";
import AddEntryPage from "@/app/(app)/entries/new/page";
import { en } from "@/messages/en";
import { startBackend, stopBackend } from "@/test/backend";
import {
  chooseCurrency,
  offeredCurrencies,
  openCurrencies,
  searchCurrency,
} from "@/test/currency-field";
import { renderPage } from "@/test/render";
import { addEntry, changeEntry, deleteEntry } from "./actions";

const SESSION_ID = "0c2f4a52-7d0e-4c0b-8f43-1b6f2a9d3e71";

const { connection, router } = vi.hoisted(() => ({
  connection: { lost: false },
  router: { refresh: vi.fn(), push: vi.fn() },
}));

vi.mock("next/headers", () => ({
  cookies: async () => {
    if (connection.lost) {
      throw new Error("Failed to fetch");
    }
    return { get: () => ({ value: SESSION_ID }) };
  },
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`Redirect to ${path}`);
  },
  notFound: () => {
    throw new Error("Not found");
  },
  RedirectType: { replace: "replace" },
  unstable_rethrow: () => {},
  useRouter: () => router,
}));

const GROCERIES = {
  id: "00000000-0000-7000-8000-000000000002",
  type: "SPENDING",
  date: "2026-12-20",
  amount: "1234.50",
  currency: "UAH",
  exchangeRate: "1",
  rateDirection: "TO_BASE",
  baseAmount: "1234.50",
  category: { id: "c1", name: "Groceries" },
  member: { userId: "1", displayName: "Sam" },
  note: null,
};
const PARCEL = {
  ...GROCERIES,
  id: "s1",
  date: "2025-02-03",
  baseAmount: "8.00",
  category: null,
  note: "<b>Parcel</b> to Kim",
};

const REFUND = {
  ...GROCERIES,
  id: "00000000-0000-7000-8000-000000000005",
  type: "REFUND",
  amount: "100.00",
  currency: "USD",
  exchangeRate: "41.25",
  baseAmount: "4125.00",
};
const SALARY = {
  ...GROCERIES,
  id: "00000000-0000-7000-8000-000000000006",
  type: "INCOME",
  category: { id: "c4", name: "Зарплата" },
};

/** Has a former currency, an archived category and an inactive member. */
const FOREIGN = {
  ...GROCERIES,
  id: "00000000-0000-7000-8000-000000000004",
  date: "2025-02-03",
  amount: "1000.50",
  currency: "HRK",
  exchangeRate: "5.6789",
  rateDirection: "FROM_BASE",
  baseAmount: "176.18",
  category: { id: "c2", name: "Хобі" },
  member: { userId: "3", displayName: "Kim" },
  note: "Pizza",
};

let answers: Record<string, unknown>;
let addAnswer: [number, unknown];
/** What the backend answers to PUT and DELETE. */
let changeAnswer: [number, unknown];
/** Why the backend refuses every range, if it does. */
let refusal: string | undefined;
/** The entries the backend received. */
let added: unknown[];
/** The other changes the backend received. */
let changes: { request: string; body?: unknown }[];

beforeEach(async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  // Already Christmas Eve on the phone, but not yet in UTC.
  vi.stubEnv("TZ", "Europe/Kyiv");
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T22:30Z") });
  connection.lost = false;
  addAnswer = [201, GROCERIES];
  changeAnswer = [200, FOREIGN];
  refusal = undefined;
  added = [];
  changes = [];
  answers = {
    "/api/v1/session": {
      user: { id: "2", username: "alex", displayName: "Alex" },
      passwordChangeRequired: false,
      household: {
        id: "9",
        name: "Our home",
        baseCurrency: "UAH",
        role: "MEMBER",
      },
    },
    "/api/v1/households/9/entries/recent": [GROCERIES, PARCEL],
    // As PostgreSQL sorts them.
    "/api/v1/households/9/categories": [
      { id: "c1", kind: "SPENDING", name: "Продукти", archived: false },
      { id: "c2", kind: "SPENDING", name: "Хобі", archived: true },
      { id: "c3", kind: "SPENDING", name: "Їжа", archived: false },
      { id: "c4", kind: "INCOME", name: "Зарплата", archived: false },
    ],
    "/api/v1/currencies": [
      { code: "CZK", decimals: 2 },
      { code: "EUR", decimals: 2 },
      { code: "JPY", decimals: 0 },
      { code: "UAH", decimals: 2 },
      { code: "USD", decimals: 2 },
    ],
    "/api/v1/households/9/exchange-rates": [
      {
        currency: "USD",
        rate: "41.25",
        direction: "TO_BASE",
        date: "2026-12-12",
      },
    ],
    "/api/v1/households/9/members": [
      ["1", "Sam", "OWNER", true],
      ["2", "Alex", "MEMBER", true],
      ["3", "Kim", "MEMBER", false],
    ].map(([userId, displayName, role, active]) => ({
      userId,
      displayName,
      username: displayName,
      role,
      active,
    })),
  };
  await startBackend(
    async (request: IncomingMessage, response: ServerResponse) => {
      let body = "";
      for await (const chunk of request) {
        body += chunk;
      }
      let answer: [number, unknown] = [200, answers[request.url ?? ""]];
      if (request.headers["x-auth-token"] !== SESSION_ID) {
        answer = [401, {}];
      } else if (
        `${request.method} ${request.url}` ===
        "POST /api/v1/households/9/entries"
      ) {
        added.push(JSON.parse(body));
        answer = addAnswer;
      } else if (request.method !== "GET") {
        changes.push({
          request: `${request.method} ${request.url}`,
          body: body ? JSON.parse(body) : undefined,
        });
        answer = changeAnswer;
      } else if (refusal && /\?(from|note)=/.test(request.url ?? "")) {
        answer = [400, { detail: refusal }];
      } else if (!answer[1]) {
        answer = [404, {}];
      }
      const [status, content] = answer;
      response.writeHead(status, {
        "Content-Type":
          status < 400 ? "application/json" : "application/problem+json",
      });
      response.end(JSON.stringify(content));
    },
  );
});

afterEach(async () => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  await stopBackend();
});

function home(added?: string) {
  return () => HomePage({ searchParams: Promise.resolve({ added }) });
}

/** The text of every entry, with ordinary spaces instead of the ones that don't break. */
function entries() {
  return screen
    .getAllByRole("listitem")
    .map((item) => item.textContent.replace(/\s/g, " "));
}

test("home lists the entries as the backend sorts them, in the formats of the language", async () => {
  await renderPage(home());
  expect(entries()).toEqual([
    "GroceriesSam · 20 DecUAH 1,234.50",
    "No categorySam · 3 Feb 2025<b>Parcel</b> to KimUAH 8.00",
  ]);
  expect(
    screen.getByRole("link", { name: /Groceries/ }).getAttribute("href"),
  ).toBe("/entries/00000000-0000-7000-8000-000000000002");
  expect(
    screen.getByRole("link", { name: "Add entry" }).getAttribute("href"),
  ).toBe("/entries/new");
  expect(
    screen.getByRole("link", { name: "Entries" }).getAttribute("href"),
  ).toBe("/entries");
  cleanup();

  await renderPage(home(), "uk");
  expect(entries()).toEqual([
    "GroceriesSam · 20 груд.1 234,50 ₴",
    expect.stringMatching(
      /^Без категоріїSam · 3 лют\. 2025 р\..*Kim8,00 ₴$/,
    ),
  ]);
});

test("home shows the exact amount, and that there are no entries yet", async () => {
  answers["/api/v1/households/9/entries/recent"] = [
    { ...GROCERIES, baseAmount: "999999999999.999" },
  ];
  await renderPage(home());
  expect(entries()[0]).toContain("UAH 999,999,999,999.999");
  cleanup();

  answers["/api/v1/households/9/entries/recent"] = [];
  await renderPage(home());
  expect(screen.getByText("No entries yet.")).toBeDefined();
});

test("home confirms an entry from its list once", async () => {
  window.history.replaceState(null, "", "/?added=00000000-0000-7000-8000-000000000002");
  await renderPage(home("00000000-0000-7000-8000-000000000002"));
  expect(screen.getByRole("status").textContent.replace(/\s/g, " ")).toBe(
    "Saved: Groceries, UAH 1,234.50",
  );
  expect(window.location.search).toBe("");
  cleanup();

  // Going back restores the page with the old parameter.
  await renderPage(home("00000000-0000-7000-8000-000000000002"));
  expect(screen.queryByRole("status")).toBeNull();
  cleanup();

  await renderPage(home("unknown"));
  expect(screen.queryByRole("status")).toBeNull();
});

function list(params: Awaited<Parameters<typeof EntriesPage>[0]["searchParams"]>) {
  return () => EntriesPage({ searchParams: Promise.resolve(params) });
}

/** What the backend answers for a range, with the filters if there are any. The totals and the numbers are its own, whatever the entries are. */
function answerRange(
  range: string,
  entries: unknown[],
  {
    limit = 200,
    total = "0.00",
    count = entries.length,
    income = { total: "0.00", count: 0 },
    difference = "0.00",
  }: {
    limit?: number;
    /** Of the spendings. */
    total?: string;
    /** Of all entries. */
    count?: number;
    income?: { total: string; count: number };
    difference?: string;
  } = {},
) {
  const path = "/api/v1/households/9/entries";
  answers[`${path}?${range}&limit=${limit}`] = entries;
  answers[`${path}/summary?${range}`] = {
    count,
    difference,
    income: { ...income, byCategory: [] },
    spendings: { total, count: count - income.count, byCategory: [] },
  };
}

test("income and refunds have a plus sign, and refunds say so in words", async () => {
  answers["/api/v1/households/9/entries/recent"] = [
    { ...REFUND, category: null, note: "Shoes" },
    SALARY,
    GROCERIES,
  ];
  await renderPage(home());
  expect(entries()).toEqual([
    "No category · RefundSam · 20 DecShoes+UAH 4,125.00+$100.00",
    "ЗарплатаSam · 20 Dec+UAH 1,234.50",
    "GroceriesSam · 20 DecUAH 1,234.50",
  ]);
  cleanup();

  answerRange("from=2026-12-01&to=2026-12-31", [REFUND, SALARY]);
  await renderPage(list({ month: "2026-12" }), "uk");
  expect(entries()).toEqual([
    "Groceries · ПоверненняSam+4 125,00 ₴+100,00 USD",
    "ЗарплатаSam+1 234,50 ₴",
  ]);
  expect(rows().slice(1)).toEqual([
    ["20 груд. 2026 р.", "Groceries · Повернення", "", "Sam", "+100,00 USD", "+4 125,00 ₴"],
    ["20 груд. 2026 р.", "Зарплата", "", "Sam", "", "+1 234,50 ₴"],
  ]);
});

/** Where the arrows lead, if they are there. */
function arrows() {
  return [/^Previous/, /^Next/].map((name) =>
    screen.queryByRole("link", { name })?.getAttribute("href"),
  );
}

test("a month is grouped by day, in the formats of the language", async () => {
  const ofFebruary = [
    { ...GROCERIES, date: "2026-02-20" },
    {
      ...GROCERIES,
      id: "s3",
      date: "2026-02-20",
      amount: "100.00",
      currency: "USD",
      baseAmount: "4125.00",
      note: "Pizza",
    },
    { ...PARCEL, date: "2026-02-01" },
  ];
  answerRange("from=2026-02-01&to=2026-02-28", ofFebruary, { total: "5367.50" });
  await renderPage(list({ month: "2026-02" }));
  expect(screen.getByText("3 entries")).toBeDefined();
  expect(screen.queryByRole("link", { name: "Show more" })).toBeNull();
  expect(headings()).toEqual([
    "February 2026",
    "Fri 20 February",
    "Sun 1 February",
  ]);
  expect(entries()).toEqual([
    "GroceriesSamUAH 1,234.50",
    "GroceriesSam · PizzaUAH 4,125.00$100.00",
    "No categorySam · <b>Parcel</b> to KimUAH 8.00",
  ]);
  // The same entries for a PC. Only foreign currencies have an original amount.
  expect(rows()).toEqual([
    ["Date", "Category", "Note", "Member", "Original", "Amount"],
    ["20 Feb 2026", "Groceries", "", "Sam", "", "UAH 1,234.50"],
    ["20 Feb 2026", "Groceries", "Pizza", "Sam", "$100.00", "UAH 4,125.00"],
    ["1 Feb 2026", "No category", "<b>Parcel</b> to Kim", "Sam", "", "UAH 8.00"],
  ]);
  expect(
    screen.getByRole("link", { name: "1 Feb 2026" }).getAttribute("href"),
  ).toBe("/entries/s1");
  expect(arrows()).toEqual([
    "/entries?month=2026-01",
    "/entries?month=2026-03",
  ]);
  cleanup();

  await renderPage(list({ month: "2026-02" }), "uk");
  expect(headings()).toEqual([
    "лютий 2026 р.",
    "пт, 20 лютого",
    "нд, 1 лютого",
  ]);
  expect(entries()[0]).toBe("GroceriesSam1 234,50 ₴");
});

/** The text of every cell of the table, also its headings, with ordinary spaces. */
function rows() {
  return screen
    .getAllByRole<HTMLTableRowElement>("row")
    .map((row) =>
      [...row.cells].map((cell) => cell.textContent.replace(/\s/g, " ")),
    );
}

function headings() {
  return screen
    .getAllByRole("heading")
    .map((heading) => heading.textContent.replace(/\s/g, " "));
}

test("the arrows follow the clock, without asking the backend for other months", async () => {
  // The fake backend has no answer for any other month.
  answerRange("from=2026-12-01&to=2026-12-31", []);
  await renderPage(list({ month: "2026-12" }));
  expect(screen.getByText("No entries in this month.")).toBeDefined();
  expect(arrows()).toEqual(["/entries?month=2026-11", undefined]);
  cleanup();

  answerRange("from=2025-01-01&to=2025-12-31", []);
  await renderPage(list({ year: "2025" }));
  expect(headings()).toEqual(["2025"]);
  expect(arrows()).toEqual(["/entries?year=2024", "/entries?year=2026"]);
});

test("a range of several years shows its dates and the years of the days, without arrows", async () => {
  answerRange("from=2025-02-01&to=2026-12-20", [GROCERIES, PARCEL]);
  const range = { from: "2025-02-01", to: "2026-12-20" };
  await renderPage(list(range));
  expect(headings()).toEqual([
    "1 Feb 2025 – 20 Dec 2026",
    "Sun, 20 December 2026",
    "Mon, 3 February 2025",
  ]);
  expect(arrows()).toEqual([undefined, undefined]);
  cleanup();

  await renderPage(list(range), "uk");
  expect(headings()[0]).toBe("1 лют. 2025 – 20 груд. 2026 рр.");
});

test("Show more adds 200 entries as long as there are others", async () => {
  const more = () =>
    screen.queryByRole("link", { name: "Show more" })?.getAttribute("href");
  const month = "from=2026-12-01&to=2026-12-31";
  // One entry stands for all of them, because only the number counts.
  answerRange(month, [GROCERIES], {
    count: 201,
    income: { total: "9.00", count: 11 },
  });
  await renderPage(list({ month: "2026-12" }));
  expect(more()).toBe("/entries?month=2026-12&limit=400");
  expect(screen.getByText("201 entries")).toBeDefined();
  cleanup();

  answerRange(month, [GROCERIES], { limit: 400, count: 400 });
  await renderPage(list({ month: "2026-12", limit: "400" }));
  expect(more()).toBeUndefined();
  cleanup();

  // Anything else in the address counts as the first 200.
  for (const limit of ["0", "250", "2000000000", ["400"]]) {
    await renderPage(list({ month: "2026-12", limit }));
    expect(more()).toBe("/entries?month=2026-12&limit=400");
    cleanup();
  }
});

test("filters are named, and apply to the total and the entries", async () => {
  const [food, unknown, sam] = ["c1", "c9", "01"].map(
    (end) => `00000000-0000-7000-8000-0000000000${end}`,
  );
  answers["/api/v1/households/9/categories"] = [
    { id: food, kind: "SPENDING", name: "Groceries", archived: true },
  ];
  answers["/api/v1/households/9/members"] = [
    { userId: sam, displayName: "Sam", username: "sam", role: "OWNER", active: false },
  ];
  const month = "from=2026-11-01&to=2026-11-30";
  answerRange(`${month}&categoryId=${food}&memberId=${sam}`, [GROCERIES], {
    total: "1234.50",
    count: 201,
  });
  // Twice, and once in capitals, is still one filter.
  const category = [food, food.toUpperCase()];
  await renderPage(list({ month: "2026-11", category, member: sam }));
  expect(screen.getByText("Groceries · Sam")).toBeDefined();
  expect(screen.getByText("201 entries")).toBeDefined();
  expect(entries()).toHaveLength(1);
  const filters = `category=${food}&member=${sam}`;
  expect(arrows()).toEqual([
    `/entries?month=2026-10&${filters}`,
    `/entries?month=2026-12&${filters}`,
  ]);
  const href = (name: string) =>
    screen.getByRole("link", { name }).getAttribute("href");
  expect(href("Show more")).toBe(`/entries?month=2026-11&limit=400&${filters}`);
  expect(href("Remove filters")).toBe("/entries?month=2026-11");
  cleanup();

  answerRange(`${month}&withoutCategory=true`, [PARCEL]);
  await renderPage(list({ month: "2026-11", category: "none" }), "uk");
  expect(screen.getByRole("link", { name: "Прибрати фільтри" })).toBeDefined();
  expect(entries()).toHaveLength(1);
  cleanup();

  // The household has no such category or member, so nothing matches.
  answerRange(`${month}&categoryId=${unknown}&memberId=${unknown}`, []);
  await renderPage(list({ month: "2026-11", category: unknown, member: unknown }));
  expect(screen.getByText("Unknown category · Unknown member")).toBeDefined();
  expect(screen.getByText("No entries in this month.")).toBeDefined();
  cleanup();

  // These can't be IDs, so there is no filter.
  answerRange(month, [GROCERIES, PARCEL]);
  await renderPage(list({ month: "2026-11", category: ["", "x"], member: "none" }));
  expect(screen.queryByRole("link", { name: "Remove filters" })).toBeNull();
  expect(entries()).toHaveLength(2);
});

/** The lines above the list, with ordinary spaces. */
function totals() {
  return screen
    .getAllByRole("term")
    .map((term) =>
      [term, term.nextElementSibling].map((part) =>
        part?.textContent.replace(/\s/g, " "),
      ),
    );
}

/** Where the switch leads, with a mark before the chosen kind. */
function kinds() {
  return within(screen.getByRole("group", { name: "Entries to show" }))
    .getAllByRole("button")
    .map(
      (button) =>
        (button.getAttribute("aria-pressed") === "true" ? "✓ " : "") +
        button.getAttribute("href"),
    );
}

test("income, spendings and their difference are above the list, but one kind or category has only its own total", async () => {
  const month = "from=2026-11-01&to=2026-11-30";
  const income = { total: "1000.00", count: 1 };
  const both = { total: "1234.50", count: 3, income, difference: "-234.50" };
  answerRange(month, [SALARY, GROCERIES], both);
  await renderPage(list({ month: "2026-11" }));
  expect(totals()).toEqual([
    ["Income", "UAH 1,000.00"],
    ["Spendings", "UAH 1,234.50"],
    ["Difference", "-UAH 234.50"],
  ]);
  expect(screen.getByText("3 entries")).toBeDefined();
  const all = ["month=2026-11", "month=2026-11&kind=spending", "month=2026-11&kind=income"];
  const marked = (chosen: number) =>
    all.map((query, index) => `${index === chosen ? "✓ " : ""}/entries?${query}`);
  expect(kinds()).toEqual(marked(0));
  cleanup();

  // Anything else in the address counts as no kind.
  for (const kind of ["INCOME", "refund", ["income"]]) {
    await renderPage(list({ month: "2026-11", kind }), "uk");
    expect(totals().map(([label]) => label)).toEqual(["Доходи", "Витрати", "Різниця"]);
    expect(screen.getByText("3 записи")).toBeDefined();
    cleanup();
  }

  answerRange(`${month}&kind=SPENDING`, [REFUND, GROCERIES], { total: "-9.00" });
  await renderPage(list({ month: "2026-11", kind: "spending" }));
  expect(totals()).toEqual([["Spendings", "-UAH 9.00"]]);
  expect(kinds()).toEqual(marked(1));
  cleanup();

  // Entries without a category can be of both kinds.
  answerRange(`${month}&withoutCategory=true`, [SALARY, GROCERIES], both);
  await renderPage(list({ month: "2026-11", category: "none" }));
  expect(totals().map(([label]) => label)).toEqual(["Income", "Spendings"]);
  cleanup();

  // Every link keeps the kind and the filters, and removing the filters keeps the kind.
  answerRange(`${month}&kind=INCOME&withoutCategory=true`, [SALARY], {
    count: 201,
    income: { total: "1000.00", count: 201 },
  });
  await renderPage(list({ month: "2026-11", kind: "income", category: "none" }));
  expect(totals()).toEqual([["Income", "UAH 1,000.00"]]);
  expect(kinds()).toEqual([
    "/entries?month=2026-11&category=none",
    "/entries?month=2026-11&kind=spending&category=none",
    "✓ /entries?month=2026-11&kind=income&category=none",
  ]);
  expect(arrows()).toEqual([
    "/entries?month=2026-10&kind=income&category=none",
    "/entries?month=2026-12&kind=income&category=none",
  ]);
  const href = (name: string) =>
    screen.getByRole("link", { name }).getAttribute("href");
  expect(href("Show more")).toBe(
    "/entries?month=2026-11&limit=400&kind=income&category=none",
  );
  expect(href("Remove filters")).toBe("/entries?month=2026-11&kind=income");
});

test("a search covers all dates, stays with every link and leads back to its period", async () => {
  const href = (name: string) =>
    screen.getByRole("link", { name }).getAttribute("href");
  const field = (name = "Search in notes") =>
    screen.getByRole<HTMLInputElement>("searchbox", { name });
  const both = { total: "8.00", count: 201, income: { total: "9.00", count: 1 } };
  answerRange("note=kim%20%26%20co", [GROCERIES, PARCEL], both);
  const view = await renderPage(list({ month: "2026-11", search: " kim & co " }));
  expect(headings()).toEqual([
    "“kim & co” · All dates",
    "Sun, 20 December 2026",
    "Mon, 3 February 2025",
  ]);
  expect(field().value).toBe("kim & co");
  // No difference, because these are only some of the entries.
  expect(totals()).toEqual([
    ["Income", "UAH 9.00"],
    ["Spendings", "UAH 8.00"],
  ]);
  expect(screen.queryByRole("link", { name: "Previous month" })).toBeNull();
  expect(href("Show more")).toBe("/entries?month=2026-11&limit=400&search=kim+%26+co");
  expect(kinds()[2]).toBe("/entries?month=2026-11&kind=income&search=kim+%26+co");
  expect(href("End search")).toBe("/entries?month=2026-11");

  // After Back, the field shows the text of the address, also after someone has changed it.
  fireEvent.change(field(), { target: { value: "bread" } });
  answerRange("from=2026-11-01&to=2026-11-30", []);
  view.rerender(
    <NextIntlClientProvider locale="en" messages={en}>
      {await list({ month: "2026-11" })()}
    </NextIntlClientProvider>,
  );
  expect(field().value).toBe("");
  cleanup();

  answerRange("note=kim&kind=INCOME&withoutCategory=true", []);
  await renderPage(
    list({ year: "2025", kind: "income", category: "none", search: "kim" }),
    "uk",
  );
  expect(screen.getByRole("heading", { name: "«kim» · Усі дати" })).toBeDefined();
  expect(screen.getByText("Записів не знайдено.")).toBeDefined();
  expect(href("Прибрати фільтри")).toBe("/entries?year=2025&kind=income&search=kim");
  expect(href("Завершити пошук")).toBe("/entries?year=2025&kind=income&category=none");
  cleanup();

  refusal = "The text to search for must have 1 to 100 characters.";
  await renderPage(list({ month: "2026-11", search: "x".repeat(101) }));
  expect(screen.getByRole("alert").textContent).toBe(refusal);
});

test("the search field changes only the search in the address, and ends the search when it is empty", async () => {
  answerRange("note=kim&kind=INCOME", [SALARY]);
  await renderPage(list({ month: "2026-11", kind: "income", search: "kim" }));
  // What the browser sends by itself before React runs.
  const form = screen.getByRole<HTMLFormElement>("search");
  expect([...new FormData(form)]).toEqual([
    ["search", "kim"],
    ["month", "2026-11"],
    ["kind", "income"],
  ]);
  for (const [text, address] of [
    [" Pizza ", "/entries?month=2026-11&kind=income&search=Pizza"],
    ["  ", "/entries?month=2026-11&kind=income"],
  ]) {
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: text } });
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Find" })),
    );
    expect(router.push).toHaveBeenLastCalledWith(address, { scroll: false });
  }
});

test("the dialog downloads what was clicked last or everything, and says when that failed", async () => {
  const fetchFile = vi.fn<typeof fetch>(async () => new Response(null, { status: 502 }));
  const button = (name: string) => screen.getByRole("button", { name });
  const month = "from=2026-11-01&to=2026-11-30";
  answerRange(month, [GROCERIES], { count: 201 });
  await renderPage(list({ month: "2026-11" }));
  fireEvent.click(button("Download"));
  // Only now, because the page itself reads from the backend with it.
  vi.stubGlobal("fetch", fetchFile);
  fireEvent.click(button("These 201 entries"));
  expect((await screen.findByRole("alert")).textContent).toBe(
    "The download failed. Please try again.",
  );
  expect(fetchFile.mock.lastCall?.[0]).toBe("/entries/export?month=2026-11");

  const saved = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:x" }));
  fetchFile.mockResolvedValue(
    new Response("file", {
      headers: { "Content-Disposition": 'attachment; filename="entries-x.xlsx"' },
    }),
  );
  fireEvent.click(button("All entries"));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(fetchFile.mock.lastCall?.[0]).toBe("/entries/export?all=true");
  expect((saved.mock.contexts[0] as HTMLAnchorElement).download).toBe("entries-x.xlsx");

  // Like the real one, it keeps the transition open until the results arrive.
  let answer = () => {};
  const results = new Promise<void>((resolve) => (answer = resolve));
  router.push.mockImplementationOnce(() => startTransition(() => results));
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "kim" } });
  fireEvent.click(button("Find"));
  fireEvent.click(button("Download"));
  fireEvent.click(await screen.findByRole("button", { name: "These entries" }));
  expect(fetchFile.mock.lastCall?.[0]).toBe("/entries/export?month=2026-11&search=kim");
  answer();
  cleanup();
  vi.unstubAllGlobals();

  answerRange(month, []);
  const view = await renderPage(list({ month: "2026-11" }));
  fireEvent.click(button("Download"));
  expect(button("All entries")).toBeDefined();
  expect(screen.queryByRole("button", { name: /^Th/ })).toBeNull();

  // The dialog stays open when results arrive.
  answerRange(month, [GROCERIES]);
  view.rerender(
    <NextIntlClientProvider locale="en" messages={en}>
      {await list({ month: "2026-11" })()}
    </NextIntlClientProvider>,
  );
  expect(button("This entry")).toBeDefined();
});

test("a range the backend refuses shows the reason", async () => {
  refusal = "The end of the range must not be before its start.";
  await renderPage(list({ from: "2026-12-20", to: "2026-12-10" }));
  expect(screen.getByRole("alert").textContent).toBe(refusal);
  expect(screen.queryByText("No entries in this period.")).toBeNull();
});

test("without a valid period, the current month opens", async () => {
  for (const params of [{}, { month: "2026-13" }]) {
    await expect(list(params)()).rejects.toThrow(
      "Redirect to /entries?month=2026-12",
    );
  }
  await expect(list({ kind: "income", search: "kim" })()).rejects.toThrow(
    "Redirect to /entries?month=2026-12&kind=income&search=kim",
  );
});

test("the form is prefilled and offers only active categories and members", async () => {
  await renderPage(AddEntryPage, "uk");

  const amount = screen.getByLabelText<HTMLInputElement>("Сума");
  expect(document.activeElement).toBe(amount);
  expect(amount.inputMode).toBe("decimal");
  expect(amount.placeholder).toBe("0,00");
  expect(await currencies()).toEqual(["UAH", "USD", "CZK", "EUR", "JPY"]);
  expect(currency("Валюта")).toBe("UAH");
  expect(screen.queryByLabelText(/^Курс/)).toBeNull();
  expect(screen.getByLabelText<HTMLInputElement>("Дата").value).toBe(
    "2026-12-24",
  );
  const member = screen.getByLabelText<HTMLSelectElement>("Хто заплатив");
  expect(member.value).toBe("2");
  expect([...member.options].map((option) => option.text)).toEqual([
    "Sam",
    "Alex",
  ]);
  const categories = within(screen.getByRole("group", { name: "Категорія" }));
  expect(
    categories.getAllByRole("button").map((button) => button.textContent),
  ).toEqual(["Їжа", "Продукти"]);
});

/** The codes the form offers, in this order. */
async function currencies() {
  await openCurrencies(screen.queryByLabelText("Currency") ? "Currency" : "Валюта");
  return offeredCurrencies().map((currency) => currency.slice(0, 3));
}

/** The code in the closed field. */
function currency(label = "Currency") {
  return screen.getByLabelText(label).textContent;
}

test("the search finds a part of the code or of the name in the chosen language", async () => {
  await renderPage(AddEntryPage, "uk");
  await openCurrencies("Валюта");
  searchCurrency("us");
  expect(offeredCurrencies()).toEqual(["USD – долар США"]);
  // Several matches keep their order.
  searchCurrency("С");
  expect(offeredCurrencies()).toEqual([
    "UAH – українська гривня",
    "USD – долар США",
    "CZK – чеська крона",
    "JPY – японська єна",
  ]);
  searchCurrency("dollar");
  expect(offeredCurrencies()).toEqual([]);
  expect(screen.getByText("Валюту не знайдено")).toBeDefined();

  // The keyboard alone is enough.
  searchCurrency("КРОНА");
  const search = screen.getByPlaceholderText("Пошук…");
  fireEvent.keyDown(search, { key: "ArrowDown" });
  fireEvent.keyDown(search, { key: "Enter" });
  expect(currency("Валюта")).toBe("CZK");
});

test("the form offers a base currency that has left the list, but no other such currency", async () => {
  const session = answers["/api/v1/session"] as {
    household: { baseCurrency: string };
  };
  session.household.baseCurrency = "BGN";
  answers["/api/v1/households/9/exchange-rates"] = [
    {
      currency: "HRK",
      rate: "0.26",
      direction: "TO_BASE",
      date: "2022-12-12",
    },
  ];
  await renderPage(AddEntryPage);
  expect(await currencies()).toEqual(["BGN", "CZK", "EUR", "JPY", "UAH", "USD"]);

  await chooseCurrency("Currency", "CZK");
  enter("Amount", "1000");
  enter("Rate: 1 CZK in BGN", "0.08");
  expect(preview()).toBe("= BGN 80.00");
});

test("a foreign currency starts with the last rate, which switching the direction clears", async () => {
  await renderPage(AddEntryPage, "uk");
  enter("Сума", "100");
  await chooseCurrency("Валюта", "USD");
  const rate = () => screen.getByLabelText<HTMLInputElement>(/^Курс/);
  expect(rate().labels?.[0].textContent).toBe("Курс: 1 USD у UAH");
  expect(rate().value).toBe("41,25");
  expect(screen.getByText("Курс від 12 груд.")).toBeDefined();
  expect(preview()).toBe("= 4 125,00 ₴");

  const direction = screen.getByRole("button", {
    name: "Змінити напрямок курсу",
  });
  fireEvent.click(direction);
  expect(rate().labels?.[0].textContent).toBe("Курс: 1 UAH у USD");
  expect(rate().value).toBe("");
  expect(screen.queryByText(/Курс від/)).toBeNull();
  expect(preview()).toBeUndefined();

  // A typed rate stays, without the date of the last one.
  fireEvent.change(rate(), { target: { value: "0,025" } });
  expect(preview()).toBe("= 4 000,00 ₴");
  fireEvent.click(direction);
  expect(rate().value).toBe("0,025");
  expect(screen.queryByText(/Курс від/)).toBeNull();
  expect(preview()).toBe("= 2,50 ₴");

  // Choosing the same currency again changes nothing.
  await chooseCurrency("Валюта", "USD");
  expect(rate().value).toBe("0,025");

  // Not for another currency, which was never used before.
  await chooseCurrency("Валюта", "CZK");
  expect(rate().value).toBe("");
  expect(rate().required).toBe(true);
});

/** The converted amount, with ordinary spaces instead of the ones that don't break. */
function preview() {
  return screen.queryByText(/^= /)?.textContent.replace(/\s/g, " ");
}

test("what was entered before React runs counts", async () => {
  const form = (
    <NextIntlClientProvider locale="en" messages={en}>
      {await AddEntryPage()}
    </NextIntlClientProvider>
  );
  const container = document.createElement("div");
  document.body.append(container);
  container.innerHTML = renderToString(form);
  // No events, as nobody listens yet.
  screen.getByLabelText<HTMLInputElement>("Amount").value = "100";

  render(form, { container, hydrate: true });
  await chooseCurrency("Currency", "USD");
  expect(preview()).toBe("= UAH 4,125.00");
});

test("a foreign entry is sent with its rate, and a refused one stays as entered", async () => {
  addAnswer = [400, { detail: "A reason." }];
  // The next one in this currency starts with the direction used last.
  answers["/api/v1/households/9/exchange-rates"] = [
    {
      currency: "CZK",
      rate: "0.6",
      direction: "FROM_BASE",
      date: "2026-12-12",
    },
  ];
  await renderPage(AddEntryPage);
  enter("Amount", "1000");
  await chooseCurrency("Currency", "CZK");
  expect(
    screen.getByLabelText<HTMLInputElement>("Rate: 1 UAH in CZK").value,
  ).toBe("0.6");
  enter("Rate: 1 UAH in CZK", "0,59");
  enter("Note", "Pizza");
  save();
  await screen.findByText("A reason.");

  const sent = {
    type: "SPENDING",
    amount: "1000",
    currency: "CZK",
    exchangeRate: "0.59",
    rateDirection: "FROM_BASE",
    note: "Pizza",
    date: "2026-12-24",
    memberId: "2",
  };
  expect(added).toEqual([sent]);
  expect(shown()).toEqual(["1000", "Pizza", "2026-12-24", "2"]);
  expect(currency()).toBe("CZK");
  expect(
    screen.getByLabelText<HTMLInputElement>("Rate: 1 UAH in CZK").value,
  ).toBe("0,59");
});

test("a form left open overnight moves on to the new day, but keeps a chosen one", async () => {
  await renderPage(AddEntryPage);
  const date = screen.getByLabelText<HTMLInputElement>("Date");
  vi.setSystemTime(new Date("2026-12-24T22:30Z"));
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
  expect(date.value).toBe("2026-12-25");

  enter("Date", "2026-12-01");
  vi.setSystemTime(new Date("2026-12-25T22:30Z"));
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
  expect(date.value).toBe("2026-12-01");
});

function enter(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function save() {
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
}

/** What the form shows now. */
function shown(member = "Paid by") {
  return ["Amount", "Note", "Date", member].map(
    (label) => screen.getByLabelText<HTMLInputElement>(label).value,
  );
}

test("a refused entry shows the reason and keeps what was entered", async () => {
  addAnswer = [400, { detail: "Choose a category or add a note." }];
  await renderPage(AddEntryPage);
  const category = screen.getByRole("button", { name: "Їжа" });
  fireEvent.click(category);
  fireEvent.click(category);
  enter("Amount", "43,10");
  save();
  await screen.findByText("Choose a category or add a note.");
  expect(added).toEqual([
    {
      type: "SPENDING",
      amount: "43.10",
      currency: "UAH",
      note: "",
      date: "2026-12-24",
      memberId: "2",
    },
  ]);

  // Thousands separators reach the backend, which refuses them.
  addAnswer = [400, { detail: "Another reason." }];
  fireEvent.click(category);
  enter("Amount", "1,234,567");
  enter("Note", "Pizza");
  enter("Date", "2026-12-01");
  enter("Paid by", "1");
  save();
  await screen.findByText("Another reason.");
  expect(added[1]).toEqual({
    type: "SPENDING",
    amount: "1.234,567",
    currency: "UAH",
    categoryId: "c3",
    note: "Pizza",
    date: "2026-12-01",
    memberId: "1",
  });
  expect(shown()).toEqual(["1,234,567", "Pizza", "2026-12-01", "1"]);
  expect(category.getAttribute("aria-pressed")).toBe("true");
});

test("after Save and add another, only the amount and note are cleared", async () => {
  const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  await renderPage(AddEntryPage);
  const category = screen.getByRole("button", { name: "Їжа" });
  const rate = () => screen.getByLabelText<HTMLInputElement>("Rate: 1 USD in UAH").value;
  const saveAndAddAnother = () =>
    fireEvent.click(screen.getByRole("button", { name: "Save and add another" }));
  enter("Amount", "100");
  await chooseCurrency("Currency", "USD");
  enter("Rate: 1 USD in UAH", "42,5");
  fireEvent.click(category);
  enter("Note", "Pizza");
  enter("Paid by", "1");
  saveAndAddAnother();
  expect((await screen.findByRole("status")).textContent.replace(/\s/g, " ")).toBe(
    "Saved: Groceries, UAH 1,234.50",
  );
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByLabelText("Amount")),
  );
  expect(scrollTo).toHaveBeenCalledExactlyOnceWith(0, 0);
  expect(shown()).toEqual(["", "", "2026-12-24", "1"]);
  expect(currency()).toBe("USD");
  expect(rate()).toBe("42,5");
  expect(category.getAttribute("aria-pressed")).toBe("true");

  // Nobody chose the date, so it goes on following the clock.
  vi.setSystemTime(new Date("2026-12-24T22:30Z"));
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
  fireEvent.click(category);
  enter("Amount", "7");
  enter("Note", "Tea");
  addAnswer = [400, { detail: "A reason." }];
  saveAndAddAnother();
  await screen.findByText("A reason.");
  const kept = {
    type: "SPENDING",
    currency: "USD",
    exchangeRate: "42.5",
    rateDirection: "TO_BASE",
    memberId: "1",
  };
  expect(added).toEqual([
    { ...kept, amount: "100", categoryId: "c3", note: "Pizza", date: "2026-12-24" },
    { ...kept, amount: "7", note: "Tea", date: "2026-12-25" },
  ]);
  expect(shown()).toEqual(["7", "Tea", "2026-12-25", "1"]);
  expect(rate()).toBe("42,5");
  // The last attempt saved nothing.
  expect(screen.queryByRole("status")).toBeNull();
});

/** The names of the buttons in a group, and which of them is chosen. */
function choices(group: string) {
  const buttons = within(screen.getByRole("group", { name: group })).getAllByRole("button");
  return {
    offered: buttons.map((button) => button.textContent),
    chosen: buttons.find((button) => button.ariaPressed === "true")?.textContent,
  };
}

function choose(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

test("the title, the member's field and the categories follow the type, and everything else stays", async () => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  addAnswer = [201, REFUND];
  await renderPage(AddEntryPage);
  expect(choices("Type")).toEqual({
    offered: ["Spending", "Refund", "Income"],
    chosen: "Spending",
  });
  enter("Amount", "100");
  await chooseCurrency("Currency", "USD");
  enter("Rate: 1 USD in UAH", "42,5");
  enter("Note", "Shoes");
  enter("Date", "2026-12-01");
  enter("Paid by", "1");
  choose("Їжа");

  choose("Refund");
  // Tapping it again must not leave the form without a type.
  choose("Refund");
  expect(headings()).toEqual(["Add refund"]);
  expect(choices("Type").chosen).toBe("Refund");
  expect(choices("Category").chosen).toBe("Їжа");
  expect(shown("Refunded to")).toEqual(["100", "Shoes", "2026-12-01", "1"]);
  choose("Save and add another");
  expect((await screen.findByRole("status")).textContent.replace(/\s/g, " ")).toBe(
    "Saved: Groceries, refund, +UAH 4,125.00",
  );
  expect(choices("Type").chosen).toBe("Refund");

  enter("Amount", "7");
  enter("Note", "Bonus");
  choose("Income");
  expect(headings()).toEqual(["Add income"]);
  expect(choices("Category")).toEqual({ offered: ["Зарплата"], chosen: undefined });
  expect(shown("Received by")).toEqual(["7", "Bonus", "2026-12-01", "1"]);
  choose("Зарплата");
  addAnswer = [400, { detail: "A reason." }];
  save();
  await screen.findByText("A reason.");
  const kept = {
    currency: "USD",
    exchangeRate: "42.5",
    rateDirection: "TO_BASE",
    date: "2026-12-01",
    memberId: "1",
  };
  expect(added).toEqual([
    { ...kept, type: "REFUND", amount: "100", categoryId: "c3", note: "Shoes" },
    { ...kept, type: "INCOME", amount: "7", categoryId: "c4", note: "Bonus" },
  ]);

  choose("Spending");
  expect(choices("Category").chosen).toBeUndefined();
});

test("what others change meanwhile doesn't replace the kept rate, or the member unnoticed", async () => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const members = answers["/api/v1/households/9/members"] as { active: boolean }[];
  members[2].active = true;
  const { rerender } = await renderPage(AddEntryPage);
  enter("Amount", "100");
  await chooseCurrency("Currency", "USD");
  enter("Paid by", "3");
  fireEvent.click(screen.getByRole("button", { name: "Save and add another" }));
  await screen.findByRole("status");

  // Next.js then renders the page again with the current data.
  members[2].active = false;
  answers["/api/v1/households/9/exchange-rates"] = [
    { currency: "USD", rate: "0.02", direction: "FROM_BASE", date: "2026-12-24" },
  ];
  rerender(
    <NextIntlClientProvider locale="en" messages={en}>
      {await AddEntryPage()}
    </NextIntlClientProvider>,
  );
  expect(
    screen.getByLabelText<HTMLInputElement>("Rate: 1 USD in UAH").value,
  ).toBe("41.25");
  expect(screen.getByText("Rate from 12 Dec")).toBeDefined();
  // The person signed in, not the first member.
  expect(shown()).toEqual(["", "", "2026-12-24", "2"]);
});

test("over a lost connection the values stay, and the entry may have been saved", async () => {
  await renderPage(AddEntryPage);
  enter("Amount", "5");
  enter("Note", "Pizza");
  enter("Paid by", "1");
  connection.lost = true;
  save();
  // What is changed now would be lost.
  const amount = screen.getByLabelText("Amount");
  await waitFor(() => expect(amount.matches(":disabled")).toBe(true));

  await screen.findByText(/connection failed.*may have been saved anyway/);
  expect(shown()).toEqual(["5", "Pizza", "2026-12-24", "1"]);
  await waitFor(() => expect(amount.matches(":disabled")).toBe(false));

  // Home may be an old copy without the new entry.
  expect(router.refresh).not.toHaveBeenCalled();
  cleanup();
  expect(router.refresh).toHaveBeenCalledOnce();
});

test("saving leads home, and a failure says what may have happened", async () => {
  const entry = {
    type: "SPENDING" as const,
    amount: "5",
    currency: "UAH",
    note: "Pizza",
    date: "2026-12-24",
    memberId: "2",
  };
  await expect(addEntry("9", entry)).rejects.toThrow("Redirect to /?added=00000000-0000-7000-8000-000000000002");
  addAnswer = [401, {}];
  await expect(addEntry("9", entry)).rejects.toThrow("Redirect to /sign-in");
  addAnswer = [404, { detail: "The reason." }];
  expect(await addEntry("9", entry)).toEqual({ error: "The reason." });
  addAnswer = [500, {}];
  expect(await addEntry("9", entry)).toEqual({
    error: expect.stringContaining("may have been saved anyway"),
  });
});

function edit(entry: { id: string }) {
  answers[`/api/v1/households/9/entries/${entry.id}`] = entry;
  return () => EditEntryPage({ params: Promise.resolve({ id: entry.id }) });
}

test("editing starts with the stored values, also those no longer on offer, and sends them unchanged", async () => {
  // A newer rate in the same currency must not replace the stored one.
  answers["/api/v1/households/9/exchange-rates"] = [
    { currency: "HRK", rate: "9", direction: "TO_BASE", date: "2026-12-12" },
  ];
  changeAnswer = [400, { detail: "A reason." }];
  await renderPage(edit(FOREIGN), "uk");

  const value = (label: string) =>
    screen.getByLabelText<HTMLInputElement>(label).value;
  expect(["Сума", "Нотатка", "Дата", "Хто заплатив"].map(value)).toEqual([
    "1000,50",
    "Pizza",
    "2025-02-03",
    "3",
  ]);
  expect(await currencies()).toEqual(["UAH", "HRK", "CZK", "EUR", "JPY", "USD"]);
  expect(currency("Валюта")).toBe("HRK");
  expect(value("Курс: 1 UAH у HRK")).toBe("5,6789");
  expect(preview()).toBe("= 176,18 ₴");
  expect(
    screen.getByRole("button", { name: "Хобі" }).getAttribute("aria-pressed"),
  ).toBe("true");

  expect(screen.queryByRole("button", { name: /додати ще/ })).toBeNull();

  // Otherwise, Firefox restores them after reloading, next to another currency.
  for (const label of ["Сума", "Курс: 1 UAH у HRK"]) {
    expect(screen.getByLabelText<HTMLInputElement>(label).autocomplete).toBe("off");
  }

  // Choosing the currency again brings its stored rate back.
  await chooseCurrency("Валюта", "USD");
  expect(value("Курс: 1 USD у UAH")).toBe("");
  await chooseCurrency("Валюта", "HRK");
  expect(value("Курс: 1 UAH у HRK")).toBe("5,6789");

  // In the other direction it would be wrong.
  const direction = screen.getByRole("button", {
    name: "Змінити напрямок курсу",
  });
  fireEvent.click(direction);
  expect(value("Курс: 1 HRK у UAH")).toBe("");
  fireEvent.click(direction);
  expect(value("Курс: 1 UAH у HRK")).toBe("5,6789");

  enter("Нотатка", "Pasta");
  fireEvent.click(screen.getByRole("button", { name: "Зберегти" }));
  await screen.findByText("A reason.");
  expect(changes).toEqual([
    {
      request: "PUT /api/v1/households/9/entries/00000000-0000-7000-8000-000000000004",
      body: {
        type: "SPENDING",
        amount: "1000.50",
        currency: "HRK",
        exchangeRate: "5.6789",
        rateDirection: "FROM_BASE",
        categoryId: "c2",
        note: "Pasta",
        date: "2025-02-03",
        memberId: "3",
      },
    },
  ]);
  expect(value("Нотатка")).toBe("Pasta");
});

test("income can be changed to a refund", async () => {
  changeAnswer = [400, { detail: "A reason." }];
  await renderPage(edit(SALARY));
  expect(headings()).toEqual(["Edit income"]);
  expect(choices("Category")).toEqual({ offered: ["Зарплата"], chosen: "Зарплата" });
  choose("Refund");
  expect(headings()).toEqual(["Edit refund"]);
  choose("Їжа");
  save();
  await screen.findByText("A reason.");
  expect(changes[0].body).toMatchObject({ type: "REFUND", categoryId: "c3" });
});

test("deleting asks first, and a failure says what may have happened", async () => {
  changeAnswer = [500, {}];
  await renderPage(edit(SALARY));
  // Not saved, so it doesn't change what is deleted.
  choose("Refund");
  choose("Delete");
  const dialog = within(
    await screen.findByRole("alertdialog", { name: "Delete this income?" }),
  );
  expect(changes).toEqual([]);

  fireEvent.click(dialog.getByRole("button", { name: "Delete" }));
  await dialog.findByText(/may have been deleted anyway/);
  expect(changes).toEqual([{ request: `DELETE /api/v1/households/9/entries/${SALARY.id}` }]);
});

test("changing and deleting lead to the month of the entry", async () => {
  const entry = {
    type: "SPENDING" as const,
    amount: "5",
    currency: "UAH",
    note: "Pizza",
    date: "2025-02-03",
    memberId: "2",
  };
  const toMonth = "Redirect to /entries?month=2025-02";
  await expect(changeEntry("9", "00000000-0000-7000-8000-000000000004", entry)).rejects.toThrow(toMonth);
  changeAnswer = [404, { detail: "Your household has no such entry." }];
  expect(await changeEntry("9", "00000000-0000-7000-8000-000000000004", entry)).toEqual({
    error: "Your household has no such entry.",
  });
  // Someone else was faster, or the first answer was lost.
  await expect(deleteEntry("9", "00000000-0000-7000-8000-000000000004", "2025-02")).rejects.toThrow(toMonth);
  changeAnswer = [401, {}];
  await expect(changeEntry("9", "00000000-0000-7000-8000-000000000004", entry)).rejects.toThrow("/sign-in");
  await expect(deleteEntry("9", "00000000-0000-7000-8000-000000000004", "2025-02")).rejects.toThrow("/sign-in");
});

test("an entry that is gone is not found", async () => {
  // The backend has a list at this address.
  answers["/api/v1/households/9/entries/recent"] = [GROCERIES];
  for (const id of [GROCERIES.id, "recent"]) {
    const page = EditEntryPage({ params: Promise.resolve({ id }) });
    await expect(page).rejects.toThrow("Not found");
  }
});
