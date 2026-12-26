import type { IncomingMessage, ServerResponse } from "node:http";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import HomePage from "@/app/(app)/page";
import SetupPage from "@/app/setup/page";
import { startBackend, stopBackend } from "@/test/backend";
import { request as nextIntlRequest } from "@/test/next-intl-server";
import {
  chooseCurrency,
  offeredCurrencies,
  openCurrencies,
} from "@/test/currency-field";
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
  language: "en",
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
    { ownerDisplayName: "", name: "", baseCurrency: "", language: "uk" },
    form,
  );
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

test("setup comes before home, and only once", async () => {
  await startBackend(answer);

  await expect(
    HomePage({ searchParams: Promise.resolve({}) }),
  ).rejects.toThrow("Redirect to /setup");
  await renderPage(SetupPage);

  expect(screen.getByLabelText("Base currency").textContent).toBe("Choose…");
  await openCurrencies("Base currency");
  expect(offeredCurrencies()).toEqual(["CHF – Swiss Franc", "EUR – Euro"]);
  expect(screen.getByText(/You can't change it later/)).toBeDefined();
  expect(screen.getByRole("button", { name: "Sign out" })).toBeDefined();

  household = { id: "2", name: "Our home", baseCurrency: "EUR", role: "OWNER" };
  await expect(SetupPage()).rejects.toThrow(/^Redirect to \/$/);
});

test("setup follows the language of the page", async () => {
  await startBackend(answer);
  await renderPage(SetupPage, "uk");

  expect(screen.getByLabelText("Основна валюта").textContent).toBe("Виберіть…");
  await openCurrencies("Основна валюта");
  expect(offeredCurrencies()).toEqual(["CHF – швейцарський франк", "EUR – євро"]);

  const language = screen.getByLabelText<HTMLSelectElement>("Мова перших категорій");
  expect(
    within(language)
      .getAllByRole("option")
      .map((option) => option.textContent),
  ).toEqual(["Українська", "English"]);
  expect(language.value).toBe("uk");
});

test("the first categories can have another language than the page, also after an error", async () => {
  await startBackend(answer);
  setupStatus = 400;
  await renderPage(SetupPage, "uk");
  nextIntlRequest.language = "uk";
  fill("Ваше ім’я", ENTERED.ownerDisplayName);
  fill("Назва домогосподарства", ENTERED.name);
  const currency = screen.getByLabelText("Основна валюта");
  const form = currency.closest("form")!;
  expect(form.checkValidity()).toBe(false);
  await chooseCurrency("Основна валюта", ENTERED.baseCurrency);
  expect(form.checkValidity()).toBe(true);
  fill("Мова перших категорій", "en");
  fireEvent.click(screen.getByRole("button", { name: "Завершити" }));

  expect(await screen.findByText("The reason.")).toBeDefined();
  expect(JSON.parse(received ?? "")).toEqual({ ...ENTERED, language: "en" });
  expect(
    screen.getByLabelText<HTMLSelectElement>("Мова перших категорій").value,
  ).toBe("en");
  expect(currency.textContent).toBe("EUR – євро");
  expect(new FormData(form).get("baseCurrency")).toBe("EUR");
});

test.each([
  { status: 201, target: "/" },
  { status: 403, target: "/" },
  { status: 401, target: "/sign-in" },
])("finishing setup leads to $target after $status", async ({ status, target }) => {
  await startBackend(answer);
  setupStatus = status;

  await expect(submit()).rejects.toThrow(new Error(`Redirect to ${target}`));

  expect(JSON.parse(received ?? "")).toEqual(ENTERED);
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
