import type { IncomingMessage, ServerResponse } from "node:http";
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import HomePage from "@/app/(app)/page";
import SetupPage from "@/app/setup/page";
import { startBackend, stopBackend } from "@/test/backend";
import { request as nextIntlRequest } from "@/test/next-intl-server";
import { renderPage } from "@/test/render";
import { setUpHousehold } from "./actions";

const SESSION_ID = "0c2f4a52-7d0e-4c0b-8f43-1b6f2a9d3e71";

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: SESSION_ID }) }),
}));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`Redirect to ${path}`);
  },
}));

const ENTERED = {
  ownerDisplayName: "Sam",
  name: "Our home",
  baseCurrency: "EUR",
};

let household: object | null;
let setupStatus: number;
let received: string | undefined;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  household = null;
  received = undefined;
  nextIntlRequest.language = "en";
});

afterEach(async () => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await stopBackend();
});

/** Answers a setup with the status in setupStatus. */
async function answer(request: IncomingMessage, response: ServerResponse) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
  }
  const answers: Record<string, [number, unknown]> = {
    "GET /api/v1/session": [
      200,
      {
        user: { id: "1", username: "owner", displayName: "Owner" },
        passwordChangeRequired: false,
        household,
      },
    ],
    "GET /api/v1/currencies": [
      200,
      [
        { code: "CHF", decimals: 2 },
        { code: "EUR", decimals: 2 },
      ],
    ],
    "POST /api/v1/households": [setupStatus, { detail: "The reason." }],
  };
  const known = answers[`${request.method} ${request.url}`];
  const [status, content] =
    known && request.headers["x-auth-token"] === SESSION_ID
      ? known
      : [401, {}];
  received = body || received;
  response.writeHead(status, {
    "Content-Type":
      status < 400 ? "application/json" : "application/problem+json",
  });
  response.end(JSON.stringify(content));
}

function submit() {
  const form = new FormData();
  for (const [name, value] of Object.entries(ENTERED)) {
    form.set(name, value);
  }
  return setUpHousehold(
    { ownerDisplayName: "", name: "", baseCurrency: "" },
    form,
  );
}

test("setup comes before home, and only once", async () => {
  await startBackend(answer);

  await expect(
    HomePage({ searchParams: Promise.resolve({}) }),
  ).rejects.toThrow("Redirect to /setup");
  await renderPage(SetupPage);

  const currency = screen.getByLabelText("Base currency");
  expect(
    within(currency)
      .getAllByRole("option")
      .map((option) => option.textContent),
  ).toEqual(["Choose…", "CHF – Swiss Franc", "EUR – Euro"]);
  expect(screen.getByText(/You can't change it later/)).toBeDefined();
  expect(screen.getByRole("button", { name: "Sign out" })).toBeDefined();

  household = { id: "2", name: "Our home", baseCurrency: "EUR", role: "OWNER" };
  await expect(SetupPage()).rejects.toThrow(/^Redirect to \/$/);
});

test("setup names the currencies in the chosen language", async () => {
  await startBackend(answer);
  await renderPage(SetupPage, "uk");

  const currency = screen.getByLabelText("Основна валюта");
  expect(
    within(currency)
      .getAllByRole("option")
      .map((option) => option.textContent),
  ).toEqual(["Виберіть…", "CHF – швейцарський франк", "EUR – євро"]);
});

test.each([
  { status: 201, target: "/" },
  { status: 403, target: "/" },
  { status: 401, target: "/sign-in" },
])("finishing setup leads to $target after $status", async ({ status, target }) => {
  await startBackend(answer);
  setupStatus = status;
  nextIntlRequest.language = "uk";

  await expect(submit()).rejects.toThrow(new Error(`Redirect to ${target}`));

  expect(JSON.parse(received ?? "")).toEqual({ ...ENTERED, language: "uk" });
});

test("a failed setup says why and keeps what was entered", async () => {
  await startBackend(answer);
  setupStatus = 400;
  expect(await submit()).toEqual({ ...ENTERED, error: "The reason." });

  await stopBackend();
  expect(await submit()).toEqual({
    ...ENTERED,
    error: "The server is unavailable. Try again in a moment.",
  });
});
