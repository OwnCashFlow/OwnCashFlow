/** The languages of the app, each written in its own name. */
export const LANGUAGES = { uk: "Українська", en: "English" } as const;

export type Language = keyof typeof LANGUAGES;

export const LANGUAGE_COOKIE = "owncashflow_language";

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && Object.hasOwn(LANGUAGES, value);
}

/**
 * The language a person chose, otherwise the first of the browser's preferred languages that the app has,
 * otherwise English. Neither value can be trusted, because both come from the browser.
 */
export function pickLanguage(
  chosen: string | undefined,
  acceptLanguage: string | null,
): Language {
  if (isLanguage(chosen)) {
    return chosen;
  }
  return preferredLanguages(acceptLanguage ?? "").find(isLanguage) ?? "en";
}

/** Turns "uk-UA,uk;q=0.9,en;q=0.8" into ["uk", "uk", "en"], the most preferred first. */
function preferredLanguages(acceptLanguage: string): string[] {
  return acceptLanguage
    .split(",")
    .map((entry) => {
      const [tag, ...parameters] = entry.split(";").map((part) => part.trim());
      const quality = parameters.find((part) => /^q=/i.test(part));
      return {
        language: tag.split("-")[0].toLowerCase(),
        quality: quality ? Number(quality.slice(2)) : 1,
      };
    })
    .filter(({ quality }) => quality > 0)
    .sort((a, b) => b.quality - a.quality)
    .map(({ language }) => language);
}
