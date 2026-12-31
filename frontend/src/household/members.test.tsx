import type { IncomingMessage, ServerResponse } from "node:http";
import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import MembersPage from "@/app/(app)/members/page";
import { startBackend, stopBackend } from "@/test/backend";
import { renderPage } from "@/test/render";
import {
  addMember,
  resetPassword,
  setMemberActive,
  turnOffTwoFactor,
} from "./actions";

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
const ZOE = {
  userId: "4",
  username: "zoe",
  displayName: "Zoe",
  role: "MEMBER",
  active: true,
  twoFactorEnabled: true,
};
const ENTERED = { displayName: "Alex", username: "alex" };
const ADDED = {
  member: { ...ENTERED, userId: "3", role: "MEMBER", active: true },
  temporaryPassword: PASSWORD,
};

let members: object[];
let role: string;
let addAnswer: [number, unknown];
let changeAnswer: [number, unknown];
let resetAnswer: [number, unknown];
let twoFactorAnswer: [number, unknown];
let received: string | undefined;
let requests: string[];

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  connection.lost = false;
  members = [SAM, KIM, ZOE];
  role = "OWNER";
  addAnswer = [201, ADDED];
  changeAnswer = [200, { ...ZOE, active: false }];
  resetAnswer = [200, { member: ZOE, temporaryPassword: PASSWORD }];
  twoFactorAnswer = [204, undefined];
  received = undefined;
  requests = [];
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
  requests.push(`${request.method} ${request.url}`);
  const answers: Record<string, [number, unknown]> = {
    "GET /api/v1/session": [
      200,
      {
        user: { id: "1", username: "owner", displayName: "Sam" },
        passwordChangeRequired: false,
        household: { id: "9", name: "Our home", baseCurrency: "EUR", role },
      },
    ],
    "GET /api/v1/households/9/members": [200, members],
    "POST /api/v1/households/9/members": addAnswer,
    "PATCH /api/v1/households/9/members/2": changeAnswer,
    "PATCH /api/v1/households/9/members/4": changeAnswer,
    "POST /api/v1/households/9/members/4/password-reset": resetAnswer,
    "DELETE /api/v1/households/9/members/4/two-factor": twoFactorAnswer,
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
  await renderPage(MembersPage);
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

test("everyone sees the members, but only the owner can add or change them", async () => {
  await startBackend(answer);
  await renderPage(MembersPage);

  const [sam, kim, zoe] = screen
    .getAllByRole("listitem")
    .map((item) => item.textContent);
  expect(sam).toBe("SamownerOwner");
  expect(kim).toBe("KimkimInactive");
  expect(zoe).toBe("ZoezoeTwo-factor");
  // Nothing for the owner's own entry.
  expect(
    screen
      .getAllByRole("button")
      .map((button) => button.ariaLabel ?? button.textContent),
  ).toEqual(["Add member", "Actions for Kim", "Actions for Zoe"]);

  cleanup();
  role = "MEMBER";
  await renderPage(MembersPage);
  expect(screen.getAllByRole("listitem")).toHaveLength(3);
  expect(screen.queryByRole("button")).toBeNull();
});

test("the owner comes first, then the names in the order of the chosen language", async () => {
  const named = (displayName: string) => ({
    ...ZOE,
    userId: displayName,
    displayName,
  });
  // As PostgreSQL sorts them.
  members = [SAM, ..."ГДЕЖИЙЯҐЄІЇ"].map((member) =>
    typeof member === "string" ? named(member) : member,
  );
  await startBackend(answer);
  await renderPage(MembersPage, "uk");

  const names = screen
    .getAllByRole("listitem")
    .map((item) => item.querySelector("[data-slot=item-title]")?.textContent);
  expect(names.join("")).toBe("SamГҐДЕЄЖИІЇЙЯ");
  expect(screen.getByText("Власник")).toBeDefined();
});

test("a failed attempt says why and keeps what was entered", async () => {
  await startBackend(answer);
  for (const status of [400, 404, 409]) {
    addAnswer = [status, { detail: "The reason." }];
    expect(await addMember("9", enteredForm())).toEqual({
      ...ENTERED,
      error: "The reason.",
    });
  }

  addAnswer = [401, {}];
  await expect(addMember("9", enteredForm())).rejects.toThrow(
    "Redirect to /sign-in",
  );

  await stopBackend();
  expect(await addMember("9", enteredForm())).toEqual({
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
  expect(JSON.parse(received ?? "")).toEqual(ENTERED);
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

/** Opens the menu of a member on the page and returns its entries. */
async function openActions(name: string) {
  fireEvent.click(screen.getByRole("button", { name: `Actions for ${name}` }));
  return screen.findAllByRole("menuitem");
}

/** Chooses an action for Zoe and returns the confirmation. */
async function chooseForZoe(action: string) {
  await renderPage(MembersPage);
  await openActions("Zoe");
  fireEvent.click(screen.getByRole("menuitem", { name: action }));
  return screen.findByRole("alertdialog");
}

test("resetting asks first, then shows the password until Done", async () => {
  await startBackend(answer);
  const confirmation = await chooseForZoe("Reset password");
  expect(confirmation.textContent).toContain("signed out everywhere");
  expect(requests.some((request) => request.startsWith("POST"))).toBe(false);

  fireEvent.click(
    within(confirmation).getByRole("button", { name: "Reset password" }),
  );
  await screen.findByText(PASSWORD);
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(screen.getByText(PASSWORD)).toBeDefined();
  // A failing refresh would replace the page, so it has to wait.
  expect(refresh).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(refresh).toHaveBeenCalledOnce();
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("deactivating asks first, and Cancel changes nothing", async () => {
  await startBackend(answer);
  const confirmation = await chooseForZoe("Deactivate");
  expect(confirmation.textContent).toContain("signed out everywhere");
  fireEvent.click(within(confirmation).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(received).toBeUndefined();

  await openActions("Zoe");
  fireEvent.click(screen.getByRole("menuitem", { name: "Deactivate" }));
  fireEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", {
      name: "Deactivate",
    }),
  );
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  expect(JSON.parse(received ?? "")).toEqual({ active: false });
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
});

test("two-factor sign-in can be turned off only for a member who uses it, and asks first", async () => {
  members = [SAM, { ...KIM, active: true, twoFactorEnabled: false }, ZOE];
  await startBackend(answer);
  await renderPage(MembersPage);
  const entries = await openActions("Kim");
  expect(entries.map((entry) => entry.textContent)).toEqual([
    "Reset password",
    "Deactivate",
  ]);
  cleanup();

  const confirmation = await chooseForZoe("Turn off two-factor sign-in");
  expect(confirmation.textContent).toContain("signed out everywhere");
  const change = "DELETE /api/v1/households/9/members/4/two-factor";
  expect(requests).not.toContain(change);

  fireEvent.click(
    within(confirmation).getByRole("button", {
      name: "Turn off two-factor sign-in",
    }),
  );
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  expect(requests).toContain(change);
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
});

test("an inactive member can only be reactivated, without a confirmation", async () => {
  await startBackend(answer);
  await renderPage(MembersPage);
  const entries = await openActions("Kim");
  expect(entries.map((entry) => entry.textContent)).toEqual(["Reactivate"]);

  fireEvent.click(entries[0]);
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  expect(requests).toContain("PATCH /api/v1/households/9/members/2");
  expect(JSON.parse(received ?? "")).toEqual({ active: true });
});

test("a failed reactivation opens a dialog with the reason", async () => {
  await startBackend(answer);
  await renderPage(MembersPage);
  const [reactivate] = await openActions("Kim");
  connection.lost = true;
  fireEvent.click(reactivate);

  await screen.findByText(/connection failed.*made anyway/);
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(refresh).toHaveBeenCalledOnce();
});

test("a failed change says why", async () => {
  await startBackend(answer);
  for (const status of [404, 409]) {
    resetAnswer = changeAnswer = twoFactorAnswer = [
      status,
      { detail: "The reason." },
    ];
    expect(await turnOffTwoFactor("9", "4")).toEqual({ error: "The reason." });
    expect(await resetPassword("9", "4")).toEqual({ error: "The reason." });
    expect(await setMemberActive("9", "4", false)).toEqual({ error: "The reason." });
  }

  resetAnswer = changeAnswer = twoFactorAnswer = [401, {}];
  await expect(turnOffTwoFactor("9", "4")).rejects.toThrow(
    "Redirect to /sign-in",
  );
  await expect(resetPassword("9", "4")).rejects.toThrow("Redirect to /sign-in");
  await expect(setMemberActive("9", "4", false)).rejects.toThrow(
    "Redirect to /sign-in",
  );

  await stopBackend();
  const unavailable = { error: expect.stringContaining("made anyway") };
  expect(await resetPassword("9", "4")).toEqual(unavailable);
  expect(await turnOffTwoFactor("9", "4")).toEqual(unavailable);
  expect(await setMemberActive("9", "4", false)).toEqual(unavailable);
});
