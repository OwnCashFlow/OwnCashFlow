import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { chooseLanguage } from "@/i18n/actions";
import { signOut } from "@/session/actions";
import { renderWithTexts } from "@/test/render";
import { AppHeader } from "./app-header";

vi.mock("@/i18n/actions", () => ({ chooseLanguage: vi.fn() }));
vi.mock("@/session/actions", () => ({ signOut: vi.fn() }));

afterEach(cleanup);

test("the logo leads home, and the menu leads to the pages and signs out", async () => {
  renderWithTexts(<AppHeader />);

  const logo = screen.getByRole("link", { name: "OwnCashFlow" });
  expect(logo.getAttribute("href")).toBe("/");

  fireEvent.click(screen.getByRole("button", { name: "Menu" }));

  const home = await screen.findByRole("menuitem", { name: "Home" });
  expect(home.getAttribute("href")).toBe("/");
  const spendings = screen.getByRole("menuitem", { name: "Spendings" });
  expect(spendings.getAttribute("href")).toBe("/spendings");
  const analysis = screen.getByRole("menuitem", { name: "Analysis" });
  expect(analysis.getAttribute("href")).toBe("/analysis");
  const categories = screen.getByRole("menuitem", { name: "Categories" });
  expect(categories.getAttribute("href")).toBe("/categories");
  const members = screen.getByRole("menuitem", { name: "Members" });
  expect(members.getAttribute("href")).toBe("/members");
  const account = screen.getByRole("menuitem", { name: "Account" });
  expect(account.getAttribute("href")).toBe("/account");
  fireEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
  expect(signOut).toHaveBeenCalledOnce();
});

test("the menu is in the chosen language and changes it", async () => {
  renderWithTexts(<AppHeader />, "uk");

  fireEvent.click(screen.getByRole("button", { name: "Меню" }));

  await screen.findByRole("group", { name: "Мова" });
  expect(
    screen.getAllByRole("menuitem").map((item) => item.textContent),
  ).toEqual(["Головна", "Витрати", "Аналіз", "Категорії", "Учасники", "Обліковий запис", "Вийти"]);
  const current = screen.getByRole("menuitemradio", { name: "Українська" });
  expect(current.getAttribute("aria-checked")).toBe("true");
  fireEvent.click(screen.getByRole("menuitemradio", { name: "English" }));
  expect(chooseLanguage).toHaveBeenCalledExactlyOnceWith("en");
});
