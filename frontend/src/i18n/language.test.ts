import { afterEach, expect, test, vi } from "vitest";
import { chooseLanguage } from "./actions";
import { pickLanguage, type Language } from "./language";

const { cookieStore } = vi.hoisted(() => ({ cookieStore: { set: vi.fn() } }));

vi.mock("next/headers", () => ({
  cookies: async () => cookieStore,
  headers: async () => new Headers(),
}));

afterEach(() => vi.resetAllMocks());

test.each([
  // The browser decides until a language is chosen.
  { chosen: undefined, browser: "uk-UA,uk;q=0.9,en;q=0.8", language: "uk" },
  { chosen: undefined, browser: "de-DE,de;q=0.9,uk;q=0.8,en;q=0.7", language: "uk" },
  { chosen: undefined, browser: "en;q=0.5, UK;q=0.8", language: "uk" },
  { chosen: undefined, browser: "uk;q=0, en", language: "en" },
  // None that the app has.
  { chosen: undefined, browser: "de-DE,*;q=0.5", language: "en" },
  { chosen: undefined, browser: null, language: "en" },
  // The choice wins, but only if the app has that language.
  { chosen: "en", browser: "uk", language: "en" },
  { chosen: "uk", browser: "en", language: "uk" },
  { chosen: "de", browser: "uk", language: "uk" },
  { chosen: "toString", browser: "en", language: "en" },
])(
  "cookie $chosen and browser $browser give $language",
  ({ chosen, browser, language }) => {
    expect(pickLanguage(chosen, browser)).toBe(language);
  },
);

test("choosing a language keeps it for 400 days, and ignores any other value", async () => {
  await chooseLanguage("de" as Language);
  await chooseLanguage(["uk"] as unknown as Language);
  expect(cookieStore.set).not.toHaveBeenCalled();

  await chooseLanguage("uk");
  expect(cookieStore.set).toHaveBeenCalledExactlyOnceWith(
    "owncashflow_language",
    "uk",
    expect.objectContaining({ maxAge: 34_560_000, path: "/" }),
  );
});
