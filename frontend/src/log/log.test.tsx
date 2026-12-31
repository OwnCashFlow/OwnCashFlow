import { startTransition } from "react";
import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { ActionResponse, EntryValues } from "@/api/generated";
import LogPage from "@/app/(app)/log/page";
import { rememberTimeZone } from "@/i18n/actions";
import type { LogFilterParams } from "@/log/filters";
import { startBackend, stopBackend } from "@/test/backend";
import { renderPage } from "@/test/render";

const { push, replace, cookieStore } = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  cookieStore: { values: new Map<string, string>(), set: vi.fn() },
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieStore.values.get(name);
      return value === undefined ? undefined : { value };
    },
    set: cookieStore.set,
  }),
  headers: async () => new Headers(),
}));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`Redirect to ${path}`);
  },
  notFound: () => {
    throw new Error("Not found");
  },
  useRouter: () => ({ push, replace }),
}));

const LUNCH: EntryValues = {
  type: "SPENDING",
  date: "2026-12-24",
  amount: "48.00",
  currency: "EUR",
  exchangeRate: "1",
  rateDirection: "TO_BASE",
  baseAmount: "48.00",
  category: { id: "c1", name: "Eating out" },
  member: { userId: "2", displayName: "Alex" },
  note: "<b>Lunch</b>",
};
const PIZZA: EntryValues = {
  ...LUNCH,
  amount: "1000.00",
  currency: "CZK",
  exchangeRate: "25.3",
  rateDirection: "FROM_BASE",
  baseAmount: "39.53",
  category: null,
  note: null,
};

const SAM = "00000000-0000-7000-8000-000000000001";
const ALEX = "00000000-0000-7000-8000-000000000002";
const MEMBERS = [
  { userId: SAM, displayName: "Sam", username: "sam", role: "OWNER", active: true },
  { userId: ALEX, displayName: "Alex", username: "alex", role: "MEMBER", active: false },
  { userId: "00000000-0000-7000-8000-000000000003", displayName: "Kim", username: "kim", role: "MEMBER", active: true },
];

let role: string;
let logEnabled: boolean;
/** Why the backend refuses the days, if it does. */
let refusal: string | undefined;
let answer: { actions: ActionResponse[]; hasMore: boolean };
/** The addresses the backend was asked for. */
let requests: string[];

beforeEach(async () => {
  cookieStore.values = new Map([
    ["owncashflow_session", "0c2f4a52-7d0e-4c0b-8f43-1b6f2a9d3e71"],
    ["owncashflow_time_zone", "Asia/Tokyo"],
  ]);
  vi.stubEnv("TZ", "Asia/Tokyo");
  role = "OWNER";
  logEnabled = true;
  refusal = undefined;
  answer = { actions: [], hasMore: false };
  requests = [];
  await startBackend((request, response) => {
    requests.push(request.url ?? "");
    if (refusal && request.url?.includes("/actions?")) {
      response.writeHead(400, { "Content-Type": "application/problem+json" });
      response.end(JSON.stringify({ status: 400, detail: refusal }));
      return;
    }
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(
      JSON.stringify(
        request.url === "/api/v1/session"
          ? {
              user: { id: "1", username: "sam", displayName: "Sam" },
              passwordChangeRequired: false,
              household: { id: "9", name: "Home", baseCurrency: "EUR", role, logEnabled },
            }
          : request.url === "/api/v1/households/9/members"
            ? MEMBERS
            : answer,
      ),
    );
  });
});

afterEach(async () => {
  cleanup();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
  await stopBackend();
});

function logPage(params: LogFilterParams & { limit?: string } = {}) {
  return () => LogPage({ searchParams: Promise.resolve(params) });
}

/** The last button with the name, which is that of an open dialog. */
function tap(name: string) {
  fireEvent.click(screen.getAllByRole("button", { name }).at(-1)!);
}

/** The names of the pressed buttons, and the days in the fields. */
function shownFilters() {
  const pressed = screen
    .queryAllByRole("button", { pressed: true })
    .map(({ textContent }) => textContent);
  const days = ["From", "To"].map(
    (label) => screen.getByLabelText<HTMLInputElement>(label).value,
  );
  return [...pressed, ...days];
}

function typeDay(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

/** By Sam, and the entry still exists unless it was deleted. */
function action(
  type: ActionResponse["type"],
  before?: EntryValues,
  after?: EntryValues,
): ActionResponse {
  return {
    id: "a1",
    happenedAt: "2026-12-28T15:30:10Z",
    type,
    actor: { userId: "1", displayName: "Sam" },
    entry: { id: "e1", exists: !!after, old: before, new: after },
  };
}

/** With ordinary spaces instead of the ones that don't break. */
function textOf(element: Element) {
  return element.textContent.replace(/\s/g, " ");
}

/** The label and the values of every change on the page of a single action. */
async function shownChanges(before: EntryValues, after: EntryValues) {
  answer.actions = [action("ENTRY_CHANGED", before, after)];
  await renderPage(logPage());
  const item = within(screen.getByRole("listitem"));
  const labels = item.queryAllByRole("term").map(textOf);
  const values = item.queryAllByRole("definition").map(textOf);
  cleanup();
  return labels.map((label, index) => `${label}: ${values[index]}`);
}

test.each([
  ["a member", "MEMBER", true],
  ["the owner, while the log is off,", "OWNER", false],
])("%s finds no log, and the backend isn't asked for it", async (_, who, on) => {
  role = who;
  logEnabled = on;

  await expect(renderPage(logPage())).rejects.toThrow("Not found");
  expect(requests).toEqual(["/api/v1/session"]);
});

test("the owner sees all values of added and deleted entries, by day in the time zone of the browser", async () => {
  answer.actions = [
    action("ENTRY_ADDED", undefined, PIZZA),
    {
      ...action("ENTRY_DELETED", LUNCH),
      id: "a2",
      happenedAt: "2026-12-28T10:15:00Z",
      actor: undefined,
    },
  ];
  await renderPage(logPage());

  expect(screen.getAllByRole("heading", { level: 2 }).map(textOf)).toEqual([
    "Tue, 29 December 2026",
    "Mon, 28 December 2026",
  ]);
  const items = screen.getAllByRole("listitem");
  expect(items.map(textOf)).toEqual([
    "Spending added00:30SamNo category · CZK 1,000.00€39.53 · 1 EUR = 25.3 CZK24 Dec 2026 · Alex",
    "Spending deleted19:15ServerEating out · €48.0024 Dec 2026 · Alex · <b>Lunch</b>",
  ]);
  const [, added, deleted] = screen.getAllByRole("row");
  expect(textOf(added)).toMatch(/^29 Dec 2026, 00:30SamSpending added/);
  expect(textOf(deleted)).toMatch(/^28 Dec 2026, 19:15ServerSpending deleted/);
  // One in the list and one in the table, and none for the deleted entry.
  expect(
    screen.getAllByRole("link").map((link) => link.getAttribute("href")),
  ).toEqual(["/entries/e1", "/entries/e1"]);
});

test("a change shows only the fields that differ", async () => {
  expect(
    await shownChanges(LUNCH, {
      ...LUNCH,
      amount: "50.00",
      baseAmount: "50.00",
      note: null,
    }),
  ).toEqual(["Amount: €48.00 → €50.00", "Note: <b>Lunch</b> → none"]);

  expect(
    await shownChanges(PIZZA, {
      ...PIZZA,
      exchangeRate: "0.04",
      rateDirection: "TO_BASE",
      baseAmount: "40.00",
    }),
  ).toEqual([
    "Rate: 1 EUR = 25.3 CZK → 1 CZK = 0.04 EUR",
    "Converted: €39.53 → €40.00",
  ]);

  expect(await shownChanges(LUNCH, { ...PIZZA, note: LUNCH.note })).toEqual([
    "Amount: €48.00 → CZK 1,000.00",
    "Rate: none → 1 EUR = 25.3 CZK",
    "Converted: €48.00 → €39.53",
    "Category: Eating out → none",
  ]);

  // Another category and another member, with the same names.
  expect(
    await shownChanges(LUNCH, {
      ...LUNCH,
      type: "INCOME",
      date: "2025-12-24",
      category: { id: "c2", name: "Eating out" },
      member: { userId: "3", displayName: "Alex" },
    }),
  ).toEqual([
    "Type: Spending → Income",
    "Date: 24 Dec 2026 → 24 Dec 2025",
    "Category: Eating out → Eating out",
    "Member: Alex → Alex",
  ]);
});

test("the owner sees what was done to categories, members, the household and accounts, in both languages", async () => {
  const category = { kind: "INCOME", name: "Gifts" } as const;
  const member = { new: { username: "kim", displayName: "Kim" } };
  const common = { ...action("CATEGORY_ADDED"), entry: undefined };
  answer.actions = (
    [
      { type: "CATEGORY_ADDED", category: { new: category } },
      {
        type: "CATEGORY_RENAMED",
        category: {
          old: { kind: "SPENDING", name: "Gifts" },
          new: { kind: "SPENDING", name: "Presents" },
        },
      },
      { type: "CATEGORY_ARCHIVED", category: { new: category } },
      { type: "CATEGORY_RESTORED", category: { new: category } },
      { type: "MEMBER_ADDED", member },
      { type: "MEMBER_DEACTIVATED", member },
      { type: "MEMBER_REACTIVATED", member },
      { type: "MEMBER_PASSWORD_RESET", member },
      { type: "MEMBER_TWO_FACTOR_TURNED_OFF", member },
      {
        type: "HOUSEHOLD_SET_UP",
        household: { new: { name: "Home", baseCurrency: "EUR" } },
      },
      {
        type: "NAME_CHANGED",
        member: {
          old: { username: "kim", displayName: "Kimberly" },
          ...member,
        },
      },
      { type: "PASSWORD_CHANGED" },
      { type: "OWNER_PASSWORD_RESET", actor: undefined },
      { type: "OWNER_TWO_FACTOR_TURNED_OFF", actor: undefined },
      { type: "TWO_FACTOR_TURNED_ON" },
      { type: "TWO_FACTOR_TURNED_OFF" },
      { type: "RECOVERY_CODES_REPLACED" },
      { type: "LOG_TURNED_ON", actor: undefined },
      { type: "LOG_TURNED_OFF", actor: undefined },
      {
        type: "BACKUP_RESTORED",
        actor: undefined,
        backup: { new: { takenAt: "2026-12-27T17:14:03Z" } },
      },
      { type: "SIGNED_IN" },
      { type: "SIGNED_IN_WITH_RECOVERY_CODE" },
      { type: "SIGNED_OUT" },
    ] as const
  ).map((what, index) => ({ ...common, ...what, id: `a${index}` }));

  await renderPage(logPage());
  // Without the time and the member who acted, which are the same everywhere.
  const shown = () =>
    screen
      .getAllByRole("listitem")
      .map((item) => textOf(item).replace("00:30Sam", " | "));
  expect(shown()).toEqual([
    "Category added | CategoryGiftsTypeIncome",
    "Category renamed | CategoryGifts → PresentsTypeSpendings",
    "Category archived | CategoryGiftsTypeIncome",
    "Category restored | CategoryGiftsTypeIncome",
    "Member added | MemberKimUsernamekim",
    "Member deactivated | MemberKimUsernamekim",
    "Member reactivated | MemberKimUsernamekim",
    "Password reset | MemberKimUsernamekim",
    "Member's two-factor sign-in turned off | MemberKimUsernamekim",
    "Household set up | HouseholdHomeBase currencyEUR",
    "Name changed | MemberKimberly → KimUsernamekim",
    "Password changed | ",
    "Owner's password reset00:30Server",
    "Owner's two-factor sign-in turned off00:30Server",
    "Two-factor sign-in turned on | ",
    "Two-factor sign-in turned off | ",
    "New recovery codes created | ",
    "Log turned on00:30Server",
    "Log turned off00:30Server",
    "Backup restored00:30ServerMade28 Dec 2026, 02:14",
    "Signed in | ",
    "Signed in with a recovery code | ",
    "Signed out | ",
  ]);
  expect(screen.queryByRole("link")).toBeNull();
  cleanup();

  await renderPage(logPage(), "uk");
  expect(shown().map((text) => text.split(/ \| |00:30/)[0])).toEqual([
    "Категорію додано",
    "Категорію перейменовано",
    "Категорію архівовано",
    "Категорію відновлено",
    "Учасника додано",
    "Учасника деактивовано",
    "Учасника знову активовано",
    "Пароль скинуто",
    "Двофакторний вхід учасника вимкнено",
    "Домогосподарство налаштовано",
    "Ім’я змінено",
    "Пароль змінено",
    "Пароль власника скинуто",
    "Двофакторний вхід власника вимкнено",
    "Двофакторний вхід увімкнено",
    "Двофакторний вхід вимкнено",
    "Нові коди відновлення створено",
    "Журнал увімкнено",
    "Журнал вимкнено",
    "Резервну копію відновлено",
    "Вхід у систему",
    "Вхід із кодом відновлення",
    "Вихід із системи",
  ]);
});

test("the log is also in Ukrainian", async () => {
  answer.actions = [
    action("ENTRY_CHANGED", PIZZA, { ...PIZZA, type: "REFUND", note: "Ринок" }),
  ];
  await renderPage(logPage(), "uk");

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Журнал");
  const text = textOf(screen.getByRole("listitem"));
  expect(text).toContain("Повернення змінено");
  expect(text).toContain("Нотатканемає → Ринок");
});

test("the list grows by 200, up to what the backend sends at once", async () => {
  answer = { actions: [action("ENTRY_DELETED", LUNCH)], hasMore: true };
  await renderPage(logPage({ limit: "400" }));
  const more = screen.getByRole("link", { name: "Show more" });
  expect(more.getAttribute("href")).toBe("/log?limit=600");
  expect(requests).toContain("/api/v1/households/9/actions?limit=400");
  cleanup();

  answer = { actions: [], hasMore: false };
  await renderPage(logPage({ limit: "200000" }));
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.getByText("Nothing recorded yet.")).toBeDefined();
  expect(requests).toContain("/api/v1/households/9/actions?limit=100000");
});

test("the filters of the address apply to the log, in the time zone of the browser, and stay with a longer list", async () => {
  answer = { actions: [action("ENTRY_ADDED", undefined, LUNCH)], hasMore: true };
  await renderPage(
    logPage({
      kind: ["sign-ins", "entries-deleted", "nonsense"],
      member: [ALEX, "nonsense"],
      from: "2026-12-01",
      to: "2026-02-30",
    }),
  );
  expect(requests).toContain(
    `/api/v1/households/9/actions?kind=ENTRIES_DELETED&kind=SIGN_INS&memberId=${ALEX}&from=2026-12-01&timeZone=Asia%2FTokyo&limit=200`,
  );
  expect(shownFilters()).toEqual([
    "Entries deleted",
    "Sign-ins",
    "Alex",
    "2026-12-01",
    "",
  ]);
  expect(
    screen.getByText("Entries deleted, Sign-ins · Alex · from 1 Dec 2026"),
  ).toBeDefined();
  expect(
    screen.getByRole("link", { name: "Show more" }).getAttribute("href"),
  ).toBe(
    `/log?limit=400&kind=entries-deleted&kind=sign-ins&member=${ALEX}&from=2026-12-01`,
  );
});

test("beside the log, each click applies at once, also with typed days, and builds on clicks still loading", async () => {
  let arrive = () => {};
  const results = new Promise<void>((resolve) => (arrive = resolve));
  // Like the real one, it keeps the transition open until the results arrive.
  replace.mockImplementation(() => startTransition(() => results));
  await renderPage(logPage());
  // The owner comes first, and inactive members last.
  expect(
    screen.getAllByRole("button", { pressed: false }).map(textOf),
  ).toEqual([
    "Entries added",
    "Entries changed",
    "Entries deleted",
    "Categories",
    "Household and members",
    "Accounts",
    "Sign-ins",
    "Sam",
    "Kim",
    "Alex",
  ]);

  tap("Sign-ins");
  await waitFor(() => expect(shownFilters()).toEqual(["Sign-ins", "", ""]));
  tap("Accounts");
  await waitFor(() =>
    expect(shownFilters()).toEqual(["Accounts", "Sign-ins", "", ""]),
  );
  typeDay("From", "2026-12-01");
  tap("Alex");
  await waitFor(() =>
    expect(shownFilters()).toEqual(["Accounts", "Sign-ins", "Alex", "2026-12-01", ""]),
  );
  typeDay("To", "2026-12-24");
  tap("Show");
  // A year of which only the first digits are typed.
  typeDay("To", "0202-12-24");
  tap("Alex");
  tap("Clear");
  await waitFor(() => expect(shownFilters()).toEqual(["", ""]));
  const kinds = "kind=accounts&kind=sign-ins";
  expect(replace.mock.calls.map(([path]) => path)).toEqual([
    "/log?kind=sign-ins",
    `/log?${kinds}`,
    `/log?${kinds}&member=${ALEX}&from=2026-12-01`,
    `/log?${kinds}&member=${ALEX}&from=2026-12-01&to=2026-12-24`,
    `/log?${kinds}&from=2026-12-01&to=2026-12-24`,
    "/log",
  ]);
  expect(push).not.toHaveBeenCalled();
  arrive();
});

test("on a phone, the dialog starts with the filters of the address and applies all at once", async () => {
  const unknown = "00000000-0000-7000-8000-0000000000ff";
  await renderPage(
    logPage({ kind: "categories", member: unknown, to: "2026-12-24" }),
  );
  expect(
    screen.getByText("Categories · Unknown member · until 24 Dec 2026"),
  ).toBeDefined();
  tap("Filters");
  // The dialog hides the rest of the page.
  expect(
    screen.getAllByRole("button", { pressed: true }).map(textOf),
  ).toEqual(["Categories"]);
  const dayIn = (label: string) =>
    within(screen.getByRole("dialog")).getByLabelText<HTMLInputElement>(label);
  expect(dayIn("To").value).toBe("2026-12-24");
  fireEvent.change(dayIn("From"), { target: { value: "2026-12-20" } });
  tap("Sam");
  tap("Apply");
  expect(push.mock.lastCall?.[0]).toBe(
    `/log?kind=categories&member=${SAM}&from=2026-12-20&to=2026-12-24`,
  );

  tap("Filters");
  fireEvent.change(dayIn("From"), { target: { value: "2026-12-20" } });
  tap("Clear");
  expect(dayIn("From").value).toBe("");
  expect(dayIn("To").value).toBe("");
  tap("Apply");
  expect(push.mock.lastCall?.[0]).toBe("/log");
  expect(push).toHaveBeenCalledTimes(2);
  expect(replace).not.toHaveBeenCalled();
});

test("without results, the page offers to clear the filters, and says why the backend refuses days", async () => {
  await renderPage(logPage({ kind: "accounts" }));
  expect(screen.getByText("No actions match the filters.")).toBeDefined();
  tap("Clear filters");
  expect(push.mock.lastCall?.[0]).toBe("/log");
  cleanup();

  refusal = "The end of the range must not be before its start.";
  await renderPage(logPage({ from: "2026-12-20", to: "2026-12-10" }));
  expect(screen.getByRole("alert").textContent).toBe(refusal);
  expect(shownFilters()).toEqual(["2026-12-20", "2026-12-10"]);
});

test("the time zone of the browser is kept when the page was made with another one", async () => {
  await renderPage(logPage());
  expect(cookieStore.set).not.toHaveBeenCalled();
  cleanup();

  // Anyone can change the cookie.
  cookieStore.values.set("owncashflow_time_zone", "Nowhere/Else");
  answer.actions = [action("ENTRY_ADDED", undefined, LUNCH)];
  await renderPage(logPage());
  expect(textOf(screen.getByRole("listitem"))).toContain("15:30");
  await waitFor(() =>
    expect(cookieStore.set).toHaveBeenCalledExactlyOnceWith(
      "owncashflow_time_zone",
      "Asia/Tokyo",
      expect.objectContaining({ path: "/" }),
    ),
  );

  cookieStore.set.mockClear();
  await rememberTimeZone("Nowhere/Else");
  await rememberTimeZone(["UTC"] as unknown as string);
  expect(cookieStore.set).not.toHaveBeenCalled();
});
