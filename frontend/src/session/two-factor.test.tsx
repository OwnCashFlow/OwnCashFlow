import type { IncomingMessage, ServerResponse } from "node:http";
import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import AccountPage from "@/app/(app)/account/page";
import TurnOnTwoFactorPage from "@/app/(app)/account/two-factor/page";
import { startBackend, stopBackend } from "@/test/backend";
import { renderPage } from "@/test/render";
import { SESSION_COOKIE } from "./session";

const { cookieStore, push, refresh } = vi.hoisted(() => ({
  cookieStore: { get: vi.fn(), set: vi.fn() },
  push: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => cookieStore,
  headers: async () => new Headers(),
}));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`Redirect to ${path}`);
  },
  unstable_rethrow: () => {},
  useRouter: () => ({ push, refresh }),
}));

const NEW_SESSION_ID = "5b1d7c90-3e4f-4a68-9c02-d7e8f1a2b3c4";
const SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
const URI = `otpauth://totp/OwnCashFlow:alex?secret=${SECRET}&issuer=OwnCashFlow`;
const CODES = ["k7mq-x2vd-9hbt-w4nc", "p3xr-8fzk-2mvd-q6ht"];

let twoFactor: { enabled: boolean; recoveryCodesLeft: number };
/** What the backend answers to the next changes, in this order. */
let answers: [number, unknown][];
let changes: string[];

beforeEach(async () => {
  cookieStore.get.mockReturnValue({ value: "0c2f4a52-7d0e-4c0b-8f43-1b6f2a9d3e71" });
  answers = [];
  changes = [];
  await startBackend(answer);
});

afterEach(async () => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  await stopBackend();
});

async function answer(request: IncomingMessage, response: ServerResponse) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
  }
  let status = 200;
  let content: unknown = {
    user: { id: "1", username: "alex", displayName: "Alex" },
    passwordChangeRequired: false,
    minPasswordLength: 12,
    household: { id: "2", name: "Our home", baseCurrency: "EUR", role: "MEMBER" },
  };
  if (request.method !== "GET") {
    changes.push(`${request.url?.replace("/api/v1/account/", "")} ${body}`);
    [status, content] = answers.shift()!;
  } else if (request.url?.endsWith("/two-factor")) {
    content = twoFactor;
  }
  response.writeHead(status, {
    "Content-Type":
      status < 400 ? "application/json" : "application/problem+json",
    ...(request.url?.endsWith("/confirmation") &&
      status === 200 && { "X-Auth-Token": NEW_SESSION_ID }),
  });
  response.end(content ? JSON.stringify(content) : undefined);
}

function submit(label: string, value: string, button: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.click(screen.getByRole("button", { name: button }));
}

test("turning on leads through password, app and recovery codes", async () => {
  const writeText = vi.fn(async () => {});
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  answers = [
    [400, { code: "wrong-password", detail: "The password is wrong." }],
    [201, { secret: SECRET, uri: URI }],
    [400, { code: "wrong-code", detail: "Check the clocks." }],
    [200, { recoveryCodes: CODES }],
  ];
  await renderPage(TurnOnTwoFactorPage);

  submit("Current password", "wrong", "Continue");
  expect((await screen.findByRole("alert")).textContent).toBe(
    "The password is wrong.",
  );
  submit("Current password", "an-invented-password", "Continue");

  const link = await screen.findByRole("link", { name: "Open in the app" });
  expect(link.getAttribute("href")).toBe(URI);
  expect(screen.getByTitle("QR code for the authenticator app")).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Copy key" }));
  await screen.findByText("Copied.");
  expect(writeText).toHaveBeenLastCalledWith(SECRET);

  submit("Code from the app", "000000", "Turn on");
  expect((await screen.findByRole("alert")).textContent).toBe(
    "Check the clocks.",
  );
  // The app already has this secret, so a mistyped code must not replace it.
  expect(link.isConnected).toBe(true);
  expect(cookieStore.set).not.toHaveBeenCalled();
  submit("Code from the app", "123456", "Turn on");

  await screen.findByRole("heading", { name: "Two-factor sign-in is on" });
  expect(cookieStore.set).toHaveBeenCalledExactlyOnceWith(
    SESSION_COOKIE,
    NEW_SESSION_ID,
    expect.anything(),
  );
  expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(CODES);
  fireEvent.click(screen.getByRole("button", { name: "Copy all" }));
  await screen.findByText("Copied.");
  expect(writeText).toHaveBeenLastCalledWith(CODES.join("\n"));
  expect(changes).toEqual([
    'two-factor {"password":"wrong"}',
    'two-factor {"password":"an-invented-password"}',
    'two-factor/confirmation {"code":"000000"}',
    'two-factor/confirmation {"code":"123456"}',
  ]);
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(push).toHaveBeenCalledExactlyOnceWith("/account");
});

test("too many wrong codes lead back to the password, because starting again lifts the block", async () => {
  answers = [
    [201, { secret: SECRET, uri: URI }],
    [429, { detail: "Too many failed attempts." }],
  ];
  await renderPage(TurnOnTwoFactorPage);
  submit("Current password", "an-invented-password", "Continue");
  await screen.findByLabelText("Code from the app");

  submit("Code from the app", "000000", "Turn on");

  expect((await screen.findByRole("alert")).textContent).toContain(
    "Too many wrong codes. Check the clocks",
  );
  expect(screen.getByLabelText("Current password")).toBeDefined();
});

test.each([
  { enabled: false, recoveryCodesLeft: 0, text: /^Asks for a code/, warning: false },
  { enabled: true, recoveryCodesLeft: 4, text: "4 recovery codes left", warning: false },
  { enabled: true, recoveryCodesLeft: 3, text: "3 recovery codes left", warning: true },
  { enabled: true, recoveryCodesLeft: 0, text: "No recovery codes left", warning: true },
])(
  "the account page with enabled=$enabled and $recoveryCodesLeft codes",
  async ({ enabled, recoveryCodesLeft, text, warning }) => {
    twoFactor = { enabled, recoveryCodesLeft };
    await renderPage(AccountPage);

    expect(screen.getByText(text)).toBeDefined();
    expect(screen.queryAllByText("On")).toHaveLength(enabled ? 1 : 0);
    expect(screen.queryAllByRole("note")).toHaveLength(warning ? 1 : 0);
    expect(
      screen.queryAllByRole("link", { name: "Turn on" }),
    ).toHaveLength(enabled ? 0 : 1);
    expect(
      screen.queryAllByRole("button", { name: "Turn off" }),
    ).toHaveLength(enabled ? 1 : 0);
  },
);

/** Opens a dialog on the account page and sends the password in it. */
async function sendInDialog(name: string) {
  twoFactor = { enabled: true, recoveryCodesLeft: 9 };
  await renderPage(AccountPage);
  fireEvent.click(screen.getByRole("button", { name }));
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.change(dialog.getByLabelText("Current password"), {
    target: { value: "an-invented-password" },
  });
  fireEvent.click(dialog.getByRole("button", { name }));
}

test("new recovery codes stay in the dialog until Done", async () => {
  answers = [[200, { recoveryCodes: CODES }]];
  await sendInDialog("New recovery codes");

  await screen.findByText(CODES[0]);
  expect(changes).toEqual([
    'two-factor/recovery-codes {"password":"an-invented-password"}',
  ]);
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(screen.getByText(CODES[0])).toBeDefined();
  // A failing refresh would replace the codes, so it has to wait.
  expect(refresh).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(refresh).toHaveBeenCalledOnce();
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("turning off closes the dialog and refreshes the page", async () => {
  answers = [[204, undefined]];
  await sendInDialog("Turn off");

  await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  expect(changes).toEqual([
    'two-factor/deactivation {"password":"an-invented-password"}',
  ]);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("a wrong password stays in the dialog, with the reason", async () => {
  answers = [[400, { code: "wrong-password", detail: "The password is wrong." }]];
  await sendInDialog("Turn off");

  expect((await screen.findByRole("alert")).textContent).toBe(
    "The password is wrong.",
  );
  expect(refresh).not.toHaveBeenCalled();
});
