import type { IncomingMessage, ServerResponse } from "node:http";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import AccountPage from "@/app/(app)/account/page";
import { startBackend, stopBackend } from "@/test/backend";
import { renderPage } from "@/test/render";
import { SESSION_COOKIE } from "./session";

const { cookieStore, revalidatePath } = vi.hoisted(() => ({
  cookieStore: { get: vi.fn(), set: vi.fn() },
  revalidatePath: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath }));

vi.mock("next/headers", () => ({
  cookies: async () => cookieStore,
  headers: async () => new Headers(),
}));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`Redirect to ${path}`);
  },
  unstable_rethrow: () => {},
  useRouter: () => ({}),
}));

const SESSION_ID = "0c2f4a52-7d0e-4c0b-8f43-1b6f2a9d3e71";
const NEW_SESSION_ID = "5b1d7c90-3e4f-4a68-9c02-d7e8f1a2b3c4";

let changeAnswer: [number, unknown];
let changes: string[];

beforeEach(() => {
  cookieStore.get.mockReturnValue({ value: SESSION_ID });
  changes = [];
});

afterEach(async () => {
  cleanup();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
  await stopBackend();
});

/** Knows one session, and gives the same answer to every change. */
async function answer(request: IncomingMessage, response: ServerResponse) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
  }
  const isChange = request.method !== "GET";
  if (isChange) {
    changes.push(`${request.method} ${request.url} ${body}`);
  }
  const [status, content] = isChange
    ? changeAnswer
    : [
        200,
        {
          user: { id: "1", username: "alex", displayName: "Alex" },
          passwordChangeRequired: false,
          minPasswordLength: 1,
          // The page also asks for the two-factor sign-in, which the tests here leave off.
          enabled: false,
          recoveryCodesLeft: 0,
          household: {
            id: "2",
            name: "Our home",
            baseCurrency: "EUR",
            role: "MEMBER",
          },
        },
      ];
  response.writeHead(status, {
    "Content-Type":
      status < 400 ? "application/json" : "application/problem+json",
    ...(status === 204 && { "X-Auth-Token": NEW_SESSION_ID }),
  });
  response.end(content ? JSON.stringify(content) : undefined);
}

async function openPage() {
  await startBackend(answer);
  await renderPage(AccountPage);
}

function enter(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function saveName(name: string) {
  enter("Your name", name);
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
}

function submitPasswords() {
  enter("Current password", "the-old-password");
  enter("New password", "an-invented-password");
  enter("Repeat new password", "an-invented-password");
  fireEvent.click(screen.getByRole("button", { name: "Change password" }));
}

test("a new name is saved and shown everywhere", async () => {
  changeAnswer = [200, { id: "1", username: "alex", displayName: "Sam" }];
  await openPage();
  expect(screen.getByLabelText<HTMLInputElement>("Your name").value).toBe(
    "Alex",
  );

  saveName(" Sam ");

  expect((await screen.findByRole("status")).textContent).toBe(
    "Your name is saved.",
  );
  expect(changes).toEqual(['PATCH /api/v1/account {"displayName":" Sam "}']);
  expect(screen.getByLabelText<HTMLInputElement>("Your name").value).toBe(
    "Sam",
  );
  expect(revalidatePath).toHaveBeenCalledExactlyOnceWith("/", "layout");
});

test("a rejected name stays in the form, with the reason", async () => {
  changeAnswer = [400, { status: 400, detail: "The reason." }];
  await openPage();

  saveName(" ");

  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe("The reason.");
  // Errors are in English whatever the language of the page is.
  expect(alert.lang).toBe("en");
  expect(screen.getByLabelText<HTMLInputElement>("Your name").value).toBe(" ");
});

test("changing the password sends the current one and keeps the person signed in here", async () => {
  changeAnswer = [204, undefined];
  await openPage();
  expect(
    screen.getByLabelText("Current password").getAttribute("autocomplete"),
  ).toBe("current-password");
  expect(screen.getByText("At least 1 character")).toBeDefined();

  submitPasswords();

  expect((await screen.findByRole("status")).textContent).toContain(
    "Your password is changed.",
  );
  expect(changes).toEqual([
    'PUT /api/v1/account/password {"currentPassword":"the-old-password","newPassword":"an-invented-password"}',
  ]);
  expect(cookieStore.set).toHaveBeenCalledExactlyOnceWith(
    SESSION_COOKIE,
    NEW_SESSION_ID,
    expect.anything(),
  );
});

test.each([
  {
    status: 400,
    problem: { code: "wrong-password", detail: "The current one is wrong." },
    message: "The current one is wrong.",
  },
  {
    status: 429,
    problem: {},
    message: "Too many wrong passwords. Try again later.",
  },
])(
  "a password change that fails shows: $message",
  async ({ status, problem, message }) => {
    changeAnswer = [status, problem];
    await openPage();

    submitPasswords();

    expect((await screen.findByRole("alert")).textContent).toBe(message);
    expect(cookieStore.set).not.toHaveBeenCalled();
  },
);
