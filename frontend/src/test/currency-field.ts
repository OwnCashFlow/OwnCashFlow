import { fireEvent, screen, within } from "@testing-library/react";

/** Opens the list of a currency field, if it is closed. */
export async function openCurrencies(label: string) {
  const field = screen.getByRole("combobox", { name: label });
  if (field.getAttribute("aria-expanded") !== "true") {
    fireEvent.click(field);
  }
  return within(await screen.findByRole("dialog"));
}

export async function chooseCurrency(label: string, code: string) {
  const list = await openCurrencies(label);
  fireEvent.click(list.getByRole("option", { name: new RegExp(`^${code} –`) }));
}

/** What the open list offers, in this order. */
export function offeredCurrencies() {
  return within(screen.getByRole("dialog"))
    .queryAllByRole("option")
    .map((option) => option.textContent);
}

export function searchCurrency(text: string) {
  fireEvent.change(screen.getByPlaceholderText(/^(Search|Пошук)…$/), {
    target: { value: text },
  });
}
