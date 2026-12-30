// @vitest-environment node
// The Blob of jsdom can't be sent, and the route runs only on the server.
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GET } from "@/app/(app)/entries/export/route";
import { startBackend, stopBackend } from "@/test/backend";

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: "a-session" }) }),
}));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`Redirect to ${path}`);
  },
}));

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const FOOD = "00000000-0000-7000-8000-0000000000c1";

let isSignedIn: boolean;
/** The files by the query the backend gets. */
let files: Record<string, string>;

beforeEach(async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  isSignedIn = true;
  files = {};
  await startBackend((request, response) => {
    const [path, query = ""] = (request.url ?? "").split("?");
    if (path === "/api/v1/session" && isSignedIn) {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ user: { id: "2" }, household: { id: "9" } }));
    } else if (path === "/api/v1/households/9/entries/export" && query in files) {
      response.writeHead(200, { "Content-Type": XLSX });
      response.end(files[query]);
    } else {
      response.writeHead(isSignedIn ? 500 : 401).end();
    }
  });
});

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await stopBackend();
});

function get(query: string) {
  return GET(new Request(`http://localhost/entries/export?${query}`));
}

test("the file has the entries of the address or all of them, and its name has the dates but no search", async () => {
  files = {
    "": "all",
    [`from=2026-02-01&to=2026-02-28&kind=INCOME&categoryId=${FOOD}&withoutCategory=true`]: "filtered",
    "note=kim": "found",
  };
  for (const [query, content, name] of [
    ["all=true", "all", "entries.xlsx"],
    [
      `month=2026-02&kind=income&category=${FOOD}&category=none`,
      "filtered",
      "entries-2026-02-01-to-2026-02-28.xlsx",
    ],
    ["month=2026-02&search=+kim+", "found", "entries.xlsx"],
  ]) {
    const response = await get(query);
    expect(await response.text()).toBe(content);
    expect(Object.fromEntries(response.headers)).toEqual({
      "content-type": XLSX,
      "content-disposition": `attachment; filename="${name}"`,
      "cache-control": "private, no-store",
    });
  }
  // A mistyped address must not lead to all entries.
  expect((await get("month=2026-13")).status).toBe(400);
});

test("there is no file without a session or when the backend fails", async () => {
  expect((await get("all=true")).status).toBe(502);
  isSignedIn = false;
  await expect(get("all=true")).rejects.toThrow("Redirect to /sign-in");
});
