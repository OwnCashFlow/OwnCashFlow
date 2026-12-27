import type { IncomingMessage, ServerResponse } from "node:http";
import { startTransition, type ComponentProps } from "react";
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
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { CategoryHeader } from "@/app/(app)/categories/category-header";
import CategoriesPage from "@/app/(app)/categories/page";
import { en } from "@/messages/en";
import { startBackend, stopBackend } from "@/test/backend";
import { renderPage } from "@/test/render";
import { addCategory, renameCategory, setCategoryArchived } from "./actions";
import type { CategoryKind } from "./kind";

const SESSION_ID = "0c2f4a52-7d0e-4c0b-8f43-1b6f2a9d3e71";

const { connection, push, refresh } = vi.hoisted(() => ({
  connection: { lost: false },
  push: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => {
    if (connection.lost) {
      throw new Error("Failed to fetch");
    }
    return { get: () => ({ value: SESSION_ID }) };
  },
}));

// Outside of a build, next/link is the one of the old router, which never calls onNavigate.
vi.mock("next/link", () => ({
  default: ({
    onNavigate,
    ...props
  }: ComponentProps<"a"> & { onNavigate: (event: { preventDefault: () => void }) => void }) => (
    <a {...props} onClick={(event) => onNavigate({ preventDefault: () => event.preventDefault() })} />
  ),
}));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`Redirect to ${path}`);
  },
  unstable_rethrow: () => {},
  useRouter: () => ({ push, refresh }),
}));

const PETS = { id: "1", kind: "SPENDING", name: "Pets", archived: false };
const HOBBIES = { id: "2", kind: "SPENDING", name: "Hobbies", archived: true };

const SALARY = { id: "3", kind: "INCOME", name: "Salary", archived: false };

let changeAnswer: [number, unknown];
/** The changes the backend received, with their bodies. */
let changes: [string, unknown][];

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  connection.lost = false;
  changeAnswer = [200, PETS];
  changes = [];
});

afterEach(async () => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  await stopBackend();
});

function page(kind?: string) {
  return () => CategoriesPage({ searchParams: Promise.resolve({ kind }) });
}

async function startBackendWith(categories: object[]) {
  const answers: Record<string, unknown> = {
    "/api/v1/session": {
      user: { id: "1", username: "owner", displayName: "Sam" },
      passwordChangeRequired: false,
      household: {
        id: "9",
        name: "Our home",
        baseCurrency: "UAH",
        role: "MEMBER",
      },
    },
    "/api/v1/households/9/categories": categories,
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
      } else if (request.method !== "GET") {
        changes.push([`${request.method} ${request.url}`, JSON.parse(body)]);
        answer = changeAnswer;
      }
      const [status, content] = answer;
      response.writeHead(status, {
        "Content-Type":
          status < 400 ? "application/json" : "application/problem+json",
      });
      response.end(JSON.stringify(content));
    },
  );
}

test("lists the categories in the order of the chosen language, archived ones last under a heading", async () => {
  // As PostgreSQL sorts them.
  await startBackendWith(
    [..."АГЖЯҐЄІЇ"].map((name) => ({
      id: name,
      kind: "SPENDING",
      name,
      archived: name === "А" || name === "Ґ",
    })),
  );
  await renderPage(page(), "uk");

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Категорії",
  );
  expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("Архів");
  const names = screen.getAllByRole("listitem").map((item) => item.textContent);
  expect(names.join("")).toBe("ГЄЖІЇЯ" + "АҐ");
  cleanup();
  await stopBackend();

  // No heading without any.
  await startBackendWith([PETS]);
  await renderPage(page());
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
});

test("shows the kind of the address, and Add is for it", async () => {
  await startBackendWith([PETS, SALARY]);
  await renderPage(page());
  expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Pets"]);
  const income = screen.getByRole("button", { name: "Income" });
  expect(income.getAttribute("aria-pressed")).toBe("false");
  expect(income.getAttribute("href")).toBe("/categories?kind=income");
  cleanup();

  await renderPage(page("income"));
  expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Salary"]);
  expect(screen.getByRole("button", { name: "Income" }).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("button", { name: "Spendings" }).getAttribute("href")).toBe("/categories");
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  await screen.findByRole("dialog", { name: "Add category for income" });
});

test("Add follows a click on the kind before its categories arrive, and Back closes the dialog", async () => {
  await startBackendWith([]);
  let arrive = () => {};
  const arrival = new Promise<void>((resolve) => (arrive = resolve));
  // Like the real one, it keeps the transition open until the page arrives.
  push.mockImplementation(() => startTransition(() => arrival));
  const header = (kind: CategoryKind) => (
    <NextIntlClientProvider locale="en" messages={en}>
      <CategoryHeader householdId="9" kind={kind} />
    </NextIntlClientProvider>
  );
  const { rerender } = render(header("SPENDING"));
  fireEvent.click(screen.getByRole("button", { name: "Income" }));
  expect(push).toHaveBeenCalledExactlyOnceWith("/categories?kind=income");
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Income" }).getAttribute("aria-pressed")).toBe("true"),
  );
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  await screen.findByRole("dialog", { name: "Add category for income" });

  await act(async () => {
    arrive();
    rerender(header("INCOME"));
  });
  expect(screen.getByRole("dialog", { name: "Add category for income" })).toBeDefined();
  await submitName("Bonus", "Add");
  await waitFor(() =>
    expect(changes).toEqual([
      ["POST /api/v1/households/9/categories", { kind: "INCOME", name: "Bonus" }],
    ]),
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  await screen.findByRole("dialog");
  rerender(header("SPENDING"));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

/** Opens the menu of a category on the page and returns its entries. */
async function openActions(name: string) {
  fireEvent.click(screen.getByRole("button", { name: `Actions for ${name}` }));
  return screen.findAllByRole("menuitem");
}

/** Replaces the name in the open dialog and sends it. */
async function submitName(name: string, button: string) {
  const dialog = await screen.findByRole("dialog");
  const input = within(dialog).getByLabelText<HTMLInputElement>("Name");
  const before = input.value;
  fireEvent.change(input, { target: { value: name } });
  fireEvent.click(within(dialog).getByRole("button", { name: button }));
  return before;
}

test("adding asks for a name in a dialog, which is empty again the next time", async () => {
  await startBackendWith([PETS]);
  await renderPage(page());
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  expect(await submitName("Hobby", "Add")).toBe("");

  await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  expect(changes).toEqual([["POST /api/v1/households/9/categories", { kind: "SPENDING", name: "Hobby" }]]);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  const name = await screen.findByLabelText<HTMLInputElement>("Name");
  expect(name.value).toBe("");
});

test("renaming starts with the current name, and an error keeps what was entered", async () => {
  await startBackendWith([PETS]);
  await renderPage(page());
  const [rename] = await openActions("Pets");
  fireEvent.click(rename);
  changeAnswer = [409, { detail: "This category already exists." }];
  expect(await submitName("Hobbies", "Save")).toBe("Pets");

  await screen.findByText("This category already exists.");
  expect(refresh).not.toHaveBeenCalled();
  changeAnswer = [200, PETS];
  expect(await submitName("Animals", "Save")).toBe("Hobbies");
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(changes).toEqual([
    ["PATCH /api/v1/households/9/categories/1", { name: "Hobbies" }],
    ["PATCH /api/v1/households/9/categories/1", { name: "Animals" }],
  ]);
});

test("a category can be archived, and an archived one restored", async () => {
  await startBackendWith([PETS, HOBBIES]);
  await renderPage(page());

  const ofPets = await openActions("Pets");
  expect(ofPets.map((entry) => entry.textContent)).toEqual([
    "Rename",
    "Archive",
  ]);
  fireEvent.click(ofPets[1]);
  await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());

  const ofHobbies = await openActions("Hobbies");
  expect(ofHobbies.map((entry) => entry.textContent)).toEqual([
    "Rename",
    "Restore",
  ]);
  fireEvent.click(ofHobbies[1]);
  await waitFor(() => expect(refresh).toHaveBeenCalledTimes(2));

  expect(changes).toEqual([
    ["PATCH /api/v1/households/9/categories/1", { archived: true }],
    ["PATCH /api/v1/households/9/categories/2", { archived: false }],
  ]);
});

test("archiving over a lost connection opens a dialog with the reason", async () => {
  await startBackendWith([PETS]);
  await renderPage(page());
  const [, archive] = await openActions("Pets");
  connection.lost = true;
  fireEvent.click(archive);

  await screen.findByText(/connection failed.*made anyway/);
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(refresh).toHaveBeenCalledOnce();
});

test("a failed change says why", async () => {
  await startBackendWith([PETS]);
  const attempts = [
    () => addCategory("9", "SPENDING", "Hobby"),
    () => renameCategory("9", "1", "Hobby"),
    () => setCategoryArchived("9", "1", true),
  ];
  for (const attempt of attempts) {
    for (const status of [400, 404, 409]) {
      changeAnswer = [status, { detail: "The reason." }];
      expect(await attempt()).toEqual({ error: "The reason." });
    }
    changeAnswer = [401, {}];
    await expect(attempt()).rejects.toThrow("Redirect to /sign-in");
  }

  await stopBackend();
  expect(await addCategory("9", "SPENDING", "Hobby")).toEqual({
    error: expect.stringContaining("made anyway"),
  });
});
