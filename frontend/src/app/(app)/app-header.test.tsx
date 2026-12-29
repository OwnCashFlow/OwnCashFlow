import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { chooseLanguage } from "@/i18n/actions";
import { signOut } from "@/session/actions";
import { renderWithTexts } from "@/test/render";
import { AppHeader } from "./app-header";

const { address } = vi.hoisted(() => ({ address: { path: "/" } }));

vi.mock("next/navigation", () => ({ usePathname: () => address.path }));
vi.mock("@/i18n/actions", () => ({ chooseLanguage: vi.fn() }));
vi.mock("@/session/actions", () => ({ signOut: vi.fn() }));

afterEach(cleanup);

test("the logo leads home, and the menu leads to the pages and signs out", async () => {
  renderWithTexts(<AppHeader hasLog />);

  const logo = screen.getByRole("link", { name: "OwnCashFlow" });
  expect(logo.getAttribute("href")).toBe("/");

  fireEvent.click(screen.getByRole("button", { name: "Menu" }));

  const home = await screen.findByRole("menuitem", { name: "Home" });
  expect(home.getAttribute("href")).toBe("/");
  const entries = screen.getByRole("menuitem", { name: "Entries" });
  expect(entries.getAttribute("href")).toBe("/entries");
  const analysis = screen.getByRole("menuitem", { name: "Analysis" });
  expect(analysis.getAttribute("href")).toBe("/analysis");
  const categories = screen.getByRole("menuitem", { name: "Categories" });
  expect(categories.getAttribute("href")).toBe("/categories");
  const members = screen.getByRole("menuitem", { name: "Members" });
  expect(members.getAttribute("href")).toBe("/members");
  const log = screen.getByRole("menuitem", { name: "Log" });
  expect(log.getAttribute("href")).toBe("/log");
  const account = screen.getByRole("menuitem", { name: "Account" });
  expect(account.getAttribute("href")).toBe("/account");
  fireEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
  expect(signOut).toHaveBeenCalledOnce();
});

test("the menu has no log if there is none to see, is in the chosen language and changes it", async () => {
  renderWithTexts(<AppHeader hasLog={false} />, "uk");

  fireEvent.click(screen.getByRole("button", { name: "Меню" }));

  await screen.findByRole("group", { name: "Мова" });
  expect(
    screen.getAllByRole("menuitem").map((item) => item.textContent),
  ).toEqual(["Головна", "Записи", "Аналіз", "Категорії", "Учасники", "Обліковий запис", "Вийти"]);
  const current = screen.getByRole("menuitemradio", { name: "Українська" });
  expect(current.getAttribute("aria-checked")).toBe("true");
  fireEvent.click(screen.getByRole("menuitemradio", { name: "English" }));
  expect(chooseLanguage).toHaveBeenCalledExactlyOnceWith("en");
});

test("the links for a PC lead to the pages and mark the one being shown", () => {
  /** The name, address and mark of every link after the logo. */
  const linksAt = (path: string, hasLog = false) => {
    address.path = path;
    renderWithTexts(<AppHeader hasLog={hasLog} />);
    const links = within(screen.getByRole("navigation"))
      .getAllByRole("link")
      .map((link) => [
        link.textContent,
        link.getAttribute("href"),
        link.getAttribute("aria-current"),
      ]);
    cleanup();
    return links;
  };

  expect(linksAt("/")).toEqual([
    ["Home", "/", "page"],
    ["Entries", "/entries", null],
    ["Analysis", "/analysis", null],
    ["Categories", "/categories", null],
    ["Members", "/members", null],
  ]);
  expect(linksAt("/log", true).at(-1)).toEqual(["Log", "/log", "page"]);
  const marked = (path: string) => linksAt(path).filter(([, , mark]) => mark);
  expect(marked("/entries")).toEqual([["Entries", "/entries", "page"]]);
  expect(marked("/entries/new")).toEqual([["Entries", "/entries", "true"]]);
  expect(marked("/account")).toEqual([]);
});
