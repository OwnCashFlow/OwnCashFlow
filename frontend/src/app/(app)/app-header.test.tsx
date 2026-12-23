import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { signOut } from "@/session/actions";
import { AppHeader } from "./app-header";

vi.mock("@/session/actions", () => ({ signOut: vi.fn() }));

afterEach(cleanup);

test("the menu leads to the pages and signs out", async () => {
  render(<AppHeader />);

  fireEvent.click(screen.getByRole("button", { name: "Menu" }));

  const home = await screen.findByRole("menuitem", { name: "Home" });
  expect(home.getAttribute("href")).toBe("/");
  const members = screen.getByRole("menuitem", { name: "Members" });
  expect(members.getAttribute("href")).toBe("/members");
  const account = screen.getByRole("menuitem", { name: "Account" });
  expect(account.getAttribute("href")).toBe("/account");
  fireEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
  expect(signOut).toHaveBeenCalledOnce();
});
