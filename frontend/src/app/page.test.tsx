import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import StartPage from "./page";

test("start page shows the app name and that there is nothing to use yet", () => {
  render(<StartPage />);

  expect(
    screen.getByRole("heading", { level: 1, name: "OwnCashFlow" }),
  ).toBeDefined();
  expect(screen.getByText("There is nothing to use here yet.")).toBeDefined();
});
