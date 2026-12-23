import { cleanup, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import CategoriesPage from "@/app/(app)/categories/page";
import { startBackend, stopBackend } from "@/test/backend";
import { renderPage } from "@/test/render";

const SESSION_ID = "0c2f4a52-7d0e-4c0b-8f43-1b6f2a9d3e71";

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: SESSION_ID }) }),
}));

afterEach(async () => {
  cleanup();
  vi.unstubAllEnvs();
  await stopBackend();
});

async function startBackendWith(categories: object[]) {
  const answers: Record<string, unknown> = {
    "/api/v1/session": {
      user: { id: "1", username: "owner", displayName: "Sam" },
      passwordChangeRequired: false,
      household: {
        id: "9",
        name: "Our home",
        baseCurrency: "UAH",
        role: "MEMBER",
      },
    },
    "/api/v1/categories": categories,
  };
  await startBackend((request, response) => {
    const known = request.headers["x-auth-token"] === SESSION_ID;
    response.writeHead(known ? 200 : 401, {
      "Content-Type": "application/json",
    });
    response.end(JSON.stringify(known ? answers[request.url ?? ""] : {}));
  });
}

test("lists the categories in the order of the chosen language, archived ones last", async () => {
  // As PostgreSQL sorts them.
  await startBackendWith(
    [..."АГЖЯҐЄІЇ"].map((name) => ({
      id: name,
      name,
      archived: name === "А" || name === "Ґ",
    })),
  );
  await renderPage(CategoriesPage, "uk");

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Категорії",
  );
  expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("Архів");
  const names = screen.getAllByRole("listitem").map((item) => item.textContent);
  expect(names.join("")).toBe("ГЄЖІЇЯ" + "АҐ");
});

test("without archived categories there is no heading for them", async () => {
  await startBackendWith([{ id: "1", name: "Pets", archived: false }]);
  await renderPage(CategoriesPage);

  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
});
