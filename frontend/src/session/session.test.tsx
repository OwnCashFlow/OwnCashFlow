import type { IncomingMessage, ServerResponse } from "node:http";
import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import ChangePasswordPage from "@/app/change-password/page";
import HomePage from "@/app/(app)/page";
import LogNoticePage from "@/app/log-notice/page";
import SetupPage from "@/app/setup/page";
import SignInPage from "@/app/sign-in/page";
import { confirmLogNotice } from "@/log/actions";
import { startBackend, stopBackend } from "@/test/backend";
import { renderPage } from "@/test/render";
import { replaceTemporaryPassword, signIn, signOut } from "./actions";
import { SESSION_COOKIE } from "./session";

const { cookieStore, requestHeaders } = vi.hoisted(() => ({
  cookieStore: { get: vi.fn(), set: vi.fn(), delete: vi.fn() },
  requestHeaders: new Headers(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => cookieStore,
  headers: async () => requestHeaders,
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`Redirect to ${path}`);
  },
  RedirectType: { replace: "replace" },
}));

const SESSION_ID = "0c2f4a52-7d0e-4c0b-8f43-1b6f2a9d3e71";
const PASSWORD = "k7mq-x2vd-9hbt-w4nc";
const NEW_SESSION_ID = "5b1d7c90-3e4f-4a68-9c02-d7e8f1a2b3c4";
const NEW_PASSWORD = "an-invented-password";

let requests: string[];
let passwordChangeRequired: boolean;
let hasHousehold: boolean;
let logNoticeRequired: boolean;
let role: string;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  requests = [];
  passwordChangeRequired = false;
  hasHousehold = true;
  logNoticeRequired = false;
  role = "OWNER";
});

afterEach(async () => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetAllMocks();
  requestHeaders.delete("X-Forwarded-Proto");
  await stopBackend();
});

/** Knows one user and one session, as the real backend would. */
async function answer(request: IncomingMessage, response: ServerResponse) {
  requests.push(
    `${request.method} ${request.url} ${request.headers["x-auth-token"] ?? "-"}`,
  );
  let body = "";
  for await (const chunk of request) {
    body += chunk;
  }
  const accepted =
    request.method === "POST"
      ? body === JSON.stringify({ username: "alex", password: PASSWORD })
      : request.headers["x-auth-token"] === SESSION_ID;
  if (!accepted) {
    response.writeHead(401, { "Content-Type": "application/problem+json" });
    response.end('{"title":"Unauthorized","status":401}');
  } else if (request.method === "DELETE") {
    response.writeHead(204).end();
  } else if (request.url === "/api/v1/households/2/log-notice") {
    logNoticeRequired = false;
    response.writeHead(204).end();
  } else if (request.url === "/api/v1/households/2/members") {
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(
      JSON.stringify([
        { userId: "1", username: "alex", displayName: "Alex", role: "MEMBER", active: true },
        { userId: "3", username: "sam", displayName: "Sam", role: "OWNER", active: true },
      ]),
    );
  } else if (request.method === "PUT") {
    if (body === JSON.stringify({ newPassword: NEW_PASSWORD })) {
      response.writeHead(204, { "X-Auth-Token": NEW_SESSION_ID }).end();
    } else {
      response.writeHead(400, { "Content-Type": "application/problem+json" });
      response.end(
        '{"status":400,"detail":"The reason.","code":"password-not-allowed"}',
      );
    }
  } else {
    response.writeHead(200, {
      "Content-Type": "application/json",
      ...(request.method === "POST" && { "X-Auth-Token": SESSION_ID }),
    });
    response.end(
      JSON.stringify({
        user: { id: "1", username: "alex", displayName: "Alex Example" },
        passwordChangeRequired,
        household: hasHousehold
          ? { id: "2", name: "Our home", baseCurrency: "EUR", role, logEnabled: true, logNoticeRequired }
          : null,
      }),
    );
  }
}

async function unavailableBackend() {
  await startBackend(() => {});
  await stopBackend();
}

function haveCookie(value: string) {
  cookieStore.get.mockImplementation((name: string) =>
    name === SESSION_COOKIE ? { name, value } : undefined,
  );
}

function openHome() {
  return HomePage({ searchParams: Promise.resolve({}) });
}

function submitSignIn(password: string) {
  const form = new FormData();
  form.set("username", "alex ");
  form.set("password", password);
  return signIn({ username: "" }, form);
}

test("home leads to the sign-in page without a valid session", async () => {
  await startBackend(answer);

  await expect(openHome()).rejects.toThrow("Redirect to /sign-in");
  haveCookie("ended");
  await expect(openHome()).rejects.toThrow("Redirect to /sign-in");
});

test("home fails instead of asking to sign in when the backend is unavailable", async () => {
  await unavailableBackend();
  haveCookie(SESSION_ID);

  await expect(openHome()).rejects.toThrow("Reading the session");
});

test("the sign-in page is skipped only with a valid session", async () => {
  await startBackend(answer);
  haveCookie(SESSION_ID);
  await expect(SignInPage()).rejects.toThrow(/^Redirect to \/$/);

  haveCookie("ended");
  await renderPage(SignInPage);

  expect(screen.getByLabelText("Username").getAttribute("autocomplete")).toBe(
    "username",
  );
  expect(screen.getByLabelText("Password").getAttribute("autocomplete")).toBe(
    "current-password",
  );
});

test("the sign-in page is in the chosen language and offers both", async () => {
  await renderPage(SignInPage, "uk");

  expect(screen.getByLabelText("Ім’я користувача")).toBeDefined();
  expect(screen.getByLabelText("Пароль")).toBeDefined();
  expect(screen.getByRole("button", { name: "Увійти" })).toBeDefined();
  const pressed = (name: string) =>
    screen.getByRole("button", { name }).getAttribute("aria-pressed");
  expect(pressed("Українська")).toBe("true");
  expect(pressed("English")).toBe("false");
});

test("a required password change comes before every other page", async () => {
  await startBackend(answer);
  await expect(ChangePasswordPage()).rejects.toThrow("Redirect to /sign-in");

  haveCookie(SESSION_ID);
  await expect(ChangePasswordPage()).rejects.toThrow(/^Redirect to \/$/);

  passwordChangeRequired = true;
  hasHousehold = false;
  await expect(SetupPage()).rejects.toThrow("Redirect to /change-password");
  await expect(openHome()).rejects.toThrow("Redirect to /change-password");
  await renderPage(ChangePasswordPage);

  for (const label of ["New password", "Repeat new password"]) {
    expect(screen.getByLabelText(label).getAttribute("autocomplete")).toBe(
      "new-password",
    );
  }
  expect(screen.getByRole("button", { name: "Sign out" })).toBeDefined();
});

test("the notice about the log comes after the other steps and before every other page, until it is confirmed", async () => {
  await startBackend(answer);
  haveCookie(SESSION_ID);
  logNoticeRequired = true;
  passwordChangeRequired = true;
  await expect(LogNoticePage()).rejects.toThrow("Redirect to /change-password");
  passwordChangeRequired = false;
  await expect(openHome()).rejects.toThrow("Redirect to /log-notice");

  // The page was made for someone else, who has signed out since.
  await expect(confirmLogNotice("3")).rejects.toThrow(/^Redirect to \/$/);
  expect(logNoticeRequired).toBe(true);

  await expect(confirmLogNotice("1")).rejects.toThrow(/^Redirect to \/$/);

  expect(requests.at(-1)).toBe(
    `PUT /api/v1/households/2/log-notice ${SESSION_ID}`,
  );
  await expect(LogNoticePage()).rejects.toThrow(/^Redirect to \/$/);
});

test.each([
  { role: "MEMBER", language: "en", words: /^Sam, who owns this household/, confirm: "Got it", signOut: "Sign out" },
  { role: "OWNER", language: "en", words: /only you can see/, confirm: "Got it", signOut: "Sign out" },
  { role: "MEMBER", language: "uk", words: /^Sam як власник/, confirm: "Зрозуміло", signOut: "Вийти" },
  { role: "OWNER", language: "uk", words: /лише ви бачите/, confirm: "Зрозуміло", signOut: "Вийти" },
] as const)(
  "the notice about the log has its own words for the $role in $language",
  async ({ role: ownRole, language, words, confirm, signOut: leave }) => {
    await startBackend(answer);
    haveCookie(SESSION_ID);
    logNoticeRequired = true;
    role = ownRole;

    await renderPage(LogNoticePage, language);

    expect(screen.getByText(words)).toBeDefined();
    expect(screen.getByRole("button", { name: confirm })).toBeDefined();
    expect(screen.getByRole("button", { name: leave })).toBeDefined();
  },
);

test("confirming the notice explains why it failed", async () => {
  await startBackend(answer);
  haveCookie("ended");
  await expect(confirmLogNotice("1")).rejects.toThrow("Redirect to /sign-in");

  await stopBackend();
  expect(await confirmLogNotice("1")).toEqual({
    error: "The server is unavailable. Try again in a moment.",
  });
});

test.each([
  { proto: "https", secure: true },
  { proto: "https, http", secure: true },
  { proto: "http, https", secure: false },
  { proto: undefined, secure: false },
])(
  "signing in stores the session in a cookie, X-Forwarded-Proto: $proto",
  async ({ proto, secure }) => {
    await startBackend(answer);
    if (proto) {
      requestHeaders.set("X-Forwarded-Proto", proto);
    }

    await expect(submitSignIn(PASSWORD)).rejects.toThrow(/^Redirect to \/$/);

    expect(cookieStore.set).toHaveBeenCalledExactlyOnceWith(
      SESSION_COOKIE,
      SESSION_ID,
      {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 34_560_000,
        secure,
      },
    );
  },
);

test("signing in passes on the previous session, so that the backend ends it", async () => {
  await startBackend(answer);
  haveCookie("previous");

  await expect(submitSignIn(PASSWORD)).rejects.toThrow(/^Redirect to \/$/);

  expect(requests).toEqual(["POST /api/v1/session previous"]);
});

test("signing in tells wrong credentials, too many attempts and an unavailable backend apart", async () => {
  await startBackend(answer);
  expect(await submitSignIn("wrong")).toEqual({
    username: "alex",
    error: "Wrong username or password.",
  });
  await stopBackend();

  await startBackend((_request, response) => {
    response.writeHead(429, { "Content-Type": "application/problem+json" });
    response.end('{"title":"Too Many Requests","status":429}');
  });
  expect(await submitSignIn(PASSWORD)).toEqual({
    username: "alex",
    error: "Too many failed attempts. Try again later.",
  });

  await stopBackend();
  expect(await submitSignIn(PASSWORD)).toEqual({
    username: "alex",
    error: "The server is unavailable. Try again in a moment.",
  });
  expect(cookieStore.set).not.toHaveBeenCalled();
});

function submitNewPassword(newPassword: string, repeatedPassword: string) {
  const form = new FormData();
  form.set("newPassword", newPassword);
  form.set("repeatedPassword", repeatedPassword);
  return replaceTemporaryPassword({}, form);
}

test("changing the password stores the new session", async () => {
  await startBackend(answer);
  haveCookie(SESSION_ID);

  await expect(submitNewPassword(NEW_PASSWORD, NEW_PASSWORD)).rejects.toThrow(
    /^Redirect to \/$/,
  );

  expect(requests).toEqual([`PUT /api/v1/account/password ${SESSION_ID}`]);
  expect(cookieStore.set).toHaveBeenCalledExactlyOnceWith(
    SESSION_COOKIE,
    NEW_SESSION_ID,
    expect.objectContaining({ httpOnly: true }),
  );
});

test("changing the password explains why it failed", async () => {
  await startBackend(answer);
  haveCookie(SESSION_ID);

  expect(await submitNewPassword(NEW_PASSWORD, "something else")).toEqual({
    error: "The two passwords are not the same.",
  });
  expect(requests).toEqual([]);
  expect(await submitNewPassword("short", "short")).toEqual({
    error: "The reason.",
  });

  haveCookie("ended");
  await expect(submitNewPassword(NEW_PASSWORD, NEW_PASSWORD)).rejects.toThrow(
    "Redirect to /sign-in",
  );

  await stopBackend();
  expect(await submitNewPassword(NEW_PASSWORD, NEW_PASSWORD)).toEqual({
    error:
      "The server is unavailable. If trying again leads to the sign-in page, use your new password there.",
  });
  expect(cookieStore.set).not.toHaveBeenCalled();
});

test("signing out ends the session in the backend and removes the cookie", async () => {
  await startBackend(answer);
  haveCookie(SESSION_ID);

  await expect(signOut()).rejects.toThrow("Redirect to /sign-in");

  expect(requests).toEqual([`DELETE /api/v1/session ${SESSION_ID}`]);
  expect(cookieStore.delete).toHaveBeenCalledExactlyOnceWith(SESSION_COOKIE);
});

test("signing out removes the cookie even when the backend is unavailable", async () => {
  await unavailableBackend();
  haveCookie(SESSION_ID);

  await expect(signOut()).rejects.toThrow("Redirect to /sign-in");

  expect(cookieStore.delete).toHaveBeenCalledExactlyOnceWith(SESSION_COOKIE);
});
