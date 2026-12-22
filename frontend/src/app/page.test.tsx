import { createServer, type RequestListener, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import StartPage from "./page";

let backend: Server | undefined;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await stopBackend();
});

async function startBackend(listener: RequestListener) {
  const server = createServer(listener);
  backend = server;
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", resolve),
  );
  const { port } = server.address() as AddressInfo;
  // The trailing slash is there because users may add one.
  vi.stubEnv("BACKEND_URL", `http://127.0.0.1:${port}/`);
}

async function stopBackend() {
  const server = backend;
  backend = undefined;
  if (server) {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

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

  render(await StartPage());

  expect(screen.getByText("1.2.3")).toBeDefined();
  expect(screen.getByText("4.5")).toBeDefined();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("shows a message when the backend can't be reached", async () => {
  await startBackend(() => {});
  await stopBackend();

  render(await StartPage());

  expectUnavailableMessage();
});

test("shows a message without details when the backend reports an error", async () => {
  await startBackend((_request, response) => {
    response.statusCode = 503;
    response.setHeader("Content-Type", "application/problem+json");
    response.end('{"status":503,"detail":"The database is unavailable."}');
  });

  render(await StartPage());

  expectUnavailableMessage();
  expect(screen.queryByText(/database/)).toBeNull();
});

test("shows a message when something other than the backend answers", async () => {
  await startBackend((_request, response) => {
    response.setHeader("Content-Type", "text/html");
    response.end("<p>Welcome</p>");
  });

  render(await StartPage());

  expectUnavailableMessage();
});
