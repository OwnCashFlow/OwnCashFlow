import type { IncomingMessage, ServerResponse } from "node:http";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import HomePage from "@/app/page";
import SignInPage from "@/app/sign-in/page";
import { startBackend, stopBackend } from "@/test/backend";
import { signIn, signOut } from "./actions";
import { SESSION_COOKIE } from "./session";

const { cookieStore, requestHeaders } = vi.hoisted(() => ({
  cookieStore: { get: vi.fn(), set: vi.fn(), delete: vi.fn() },
  requestHeaders: new Headers(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => cookieStore,
  headers: async () => requestHeaders,
}));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`Redirect to ${path}`);
  },
}));

const SESSION_ID = "0c2f4a52-7d0e-4c0b-8f43-1b6f2a9d3e71";
const PASSWORD = "k7mq-x2vd-9hbt-w4nc";

let requests: string[];

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  requests = [];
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
  } else {
    response.writeHead(200, {
      "Content-Type": "application/json",
      ...(request.method === "POST" && { "X-Auth-Token": SESSION_ID }),
    });
    response.end(
      JSON.stringify({
        user: { id: "1", username: "alex", displayName: "Alex Example" },
        passwordChangeRequired: false,
        household: null,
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

function submitSignIn(password: string) {
  const form = new FormData();
  form.set("username", "alex ");
  form.set("password", password);
  return signIn({ username: "" }, form);
}

test("home greets the person who is signed in", async () => {
  await startBackend(answer);
  haveCookie(SESSION_ID);

  render(await HomePage());

  expect(screen.getByRole("heading").textContent).toBe("Hello, Alex Example");
  expect(screen.getByRole("button", { name: "Sign out" })).toBeDefined();
});

test("home leads to the sign-in page without a valid session", async () => {
  await startBackend(answer);

  await expect(HomePage()).rejects.toThrow("Redirect to /sign-in");
  haveCookie("ended");
  await expect(HomePage()).rejects.toThrow("Redirect to /sign-in");
});

test("home fails instead of asking to sign in when the backend is unavailable", async () => {
  await unavailableBackend();
  haveCookie(SESSION_ID);

  await expect(HomePage()).rejects.toThrow("Reading the session");
});

test("the sign-in page is skipped only with a valid session", async () => {
  await startBackend(answer);
  haveCookie(SESSION_ID);
  await expect(SignInPage()).rejects.toThrow(/^Redirect to \/$/);

  haveCookie("ended");
  render(await SignInPage());

  expect(screen.getByLabelText("Username").getAttribute("autocomplete")).toBe(
    "username",
  );
  expect(screen.getByLabelText("Password").getAttribute("autocomplete")).toBe(
    "current-password",
  );
});

test.each([
  { proto: "https", secure: true },
  { proto: "https, http", secure: true },
  { proto: "http", secure: false },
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
