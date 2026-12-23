import type { IncomingMessage, ServerResponse } from "node:http";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import MembersPage from "@/app/(app)/members/page";
import { startBackend, stopBackend } from "@/test/backend";
import { addMember } from "./actions";

const SESSION_ID = "0c2f4a52-7d0e-4c0b-8f43-1b6f2a9d3e71";
const PASSWORD = "k7mq-x2vd-9hbt-w4nc";

const { connection, refresh } = vi.hoisted(() => ({
  connection: { lost: false },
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

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`Redirect to ${path}`);
  },
  unstable_rethrow: () => {},
  useRouter: () => ({ refresh }),
}));

const SAM = {
  userId: "1",
  username: "owner",
  displayName: "Sam",
  role: "OWNER",
  active: true,
};
const KIM = {
  userId: "2",
  username: "kim",
  displayName: "Kim",
  role: "MEMBER",
  active: false,
};
const ENTERED = { displayName: "Alex", username: "alex" };
const ADDED = {
  member: { ...ENTERED, userId: "3", role: "MEMBER", active: true },
  temporaryPassword: PASSWORD,
};

let role: string;
let addAnswer: [number, unknown];
let received: string | undefined;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  connection.lost = false;
  role = "OWNER";
  addAnswer = [201, ADDED];
  received = undefined;
});

afterEach(async () => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  await stopBackend();
});

async function answer(request: IncomingMessage, response: ServerResponse) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
  }
  received = body || received;
  const answers: Record<string, [number, unknown]> = {
    "GET /api/v1/session": [
      200,
      {
        user: { id: "1", username: "owner", displayName: "Sam" },
        passwordChangeRequired: false,
        household: { id: "9", name: "Our home", baseCurrency: "EUR", role },
      },
    ],
    "GET /api/v1/household/members": [200, [SAM, KIM]],
    "POST /api/v1/household/members": addAnswer,
  };
  const known = answers[`${request.method} ${request.url}`];
  const [status, content] =
    known && request.headers["x-auth-token"] === SESSION_ID ? known : [401, {}];
  response.writeHead(status, {
    "Content-Type":
      status < 400 ? "application/json" : "application/problem+json",
  });
  response.end(JSON.stringify(content));
}

function enteredForm() {
  const form = new FormData();
  form.set("displayName", ENTERED.displayName);
  form.set("username", ENTERED.username);
  return form;
}

/** Fills in the dialog on the page and sends it. */
async function addAlex({ connectionLost = false } = {}) {
  render(await MembersPage());
  connection.lost = connectionLost;
  fireEvent.click(screen.getByRole("button", { name: "Add member" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText("Name"), {
    target: { value: ENTERED.displayName },
  });
  fireEvent.change(within(dialog).getByLabelText("Username"), {
    target: { value: ENTERED.username },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Add" }));
}

test("everyone sees the members, but only the owner can add one", async () => {
  await startBackend(answer);
  render(await MembersPage());

  const [sam, kim] = screen
    .getAllByRole("listitem")
    .map((item) => item.textContent);
  expect(sam).toBe("SamownerOwner");
  expect(kim).toBe("KimkimInactive");
  expect(screen.getByRole("button", { name: "Add member" })).toBeDefined();

  cleanup();
  role = "MEMBER";
  render(await MembersPage());
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
  expect(screen.queryByRole("button")).toBeNull();
});

test("adding returns the password", async () => {
  await startBackend(answer);

  expect(await addMember(enteredForm())).toEqual({ ...ENTERED, added: ADDED });

  expect(JSON.parse(received ?? "")).toEqual(ENTERED);
});

test("a failed attempt says why and keeps what was entered", async () => {
  await startBackend(answer);
  for (const status of [400, 409]) {
    addAnswer = [status, { detail: "The reason." }];
    expect(await addMember(enteredForm())).toEqual({
      ...ENTERED,
      error: "The reason.",
    });
  }

  addAnswer = [401, {}];
  await expect(addMember(enteredForm())).rejects.toThrow(
    "Redirect to /sign-in",
  );

  await stopBackend();
  expect(await addMember(enteredForm())).toEqual({
    ...ENTERED,
    error: expect.stringContaining("may have been added anyway"),
  });
});

test("the dialog shows the password until Done, and then forgets it", async () => {
  const writeText = vi.fn(async () => {});
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  await startBackend(answer);
  await addAlex();

  await screen.findByText(PASSWORD);
  fireEvent.click(screen.getByRole("button", { name: "Copy password" }));
  await screen.findByText("Copied.");
  expect(writeText).toHaveBeenCalledWith(PASSWORD);

  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(screen.getByText(PASSWORD)).toBeDefined();
  // A failing refresh would replace the page, so it has to wait.
  expect(refresh).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(refresh).toHaveBeenCalledOnce();
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  fireEvent.click(screen.getByRole("button", { name: "Add member" }));
  const name = await screen.findByLabelText<HTMLInputElement>("Name");
  expect(name.value).toBe("");
  expect(screen.queryByText(PASSWORD)).toBeNull();
});

test("without a clipboard, copying selects the password", async () => {
  await startBackend(answer);
  await addAlex();

  await screen.findByText(PASSWORD);
  fireEvent.click(screen.getByRole("button", { name: "Copy password" }));

  await screen.findByText(/doesn't allow this button to copy/);
  expect(window.getSelection()?.toString()).toBe(PASSWORD);
});

test("a lost connection keeps the dialog and what was entered", async () => {
  await startBackend(answer);
  await addAlex({ connectionLost: true });

  await screen.findByText(/connection failed.*may have been added anyway/);
  const name = screen.getByLabelText<HTMLInputElement>("Name");
  expect(name.value).toBe(ENTERED.displayName);
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(refresh).toHaveBeenCalledOnce();
});
