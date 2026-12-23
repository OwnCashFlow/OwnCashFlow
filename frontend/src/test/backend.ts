import { createServer, type RequestListener, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { vi } from "vitest";

let backend: Server | undefined;

/** Starts a fake backend and points BACKEND_URL to it. */
export async function startBackend(listener: RequestListener) {
  const server = createServer(listener);
  backend = server;
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", resolve),
  );
  const { port } = server.address() as AddressInfo;
  // The trailing slash is there because users may add one.
  vi.stubEnv("BACKEND_URL", `http://127.0.0.1:${port}/`);
}

export async function stopBackend() {
  const server = backend;
  backend = undefined;
  if (server) {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}
