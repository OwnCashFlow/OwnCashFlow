import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { startBackend, stopBackend } from "@/test/backend";
import StatusPage from "./page";

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await stopBackend();
});

function expectUnavailableMessage() {
  expect(screen.getByRole("heading", { name: "OwnCashFlow" })).toBeDefined();
  expect(screen.getByRole("alert").textContent).toBe(
    "The server is unavailable. Try again in a moment.",
  );
}

test("shows the versions reported by the backend", async () => {
  await startBackend((request, response) => {
    response.statusCode = request.url === "/api/v1/status" ? 200 : 404;
    response.setHeader("Content-Type", "application/json");
    response.end('{"version":"1.2.3","schemaVersion":"4.5"}');
  });

  render(await StatusPage());

  expect(screen.getByText("1.2.3")).toBeDefined();
  expect(screen.getByText("4.5")).toBeDefined();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("shows a message when the backend can't be reached", async () => {
  await startBackend(() => {});
  await stopBackend();

  render(await StatusPage());

  expectUnavailableMessage();
});

test("shows a message when something other than the backend answers", async () => {
  await startBackend((_request, response) => {
    response.setHeader("Content-Type", "text/html");
    response.end("<p>Welcome</p>");
  });

  render(await StatusPage());

  expectUnavailableMessage();
});
