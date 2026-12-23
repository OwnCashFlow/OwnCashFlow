import type { ReactNode } from "react";
import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { Language } from "@/i18n/language";
import { en } from "@/messages/en";
import { uk } from "@/messages/uk";
import { request } from "./next-intl-server";

/** Renders with the texts of a language, as the root layout does. */
export function renderWithTexts(ui: ReactNode, language: Language = "en") {
  return render(
    <NextIntlClientProvider locale={language} messages={{ en, uk }[language]}>
      {ui}
    </NextIntlClientProvider>,
  );
}

/** Renders a page of the app, which is a server component, in a language. */
export async function renderPage(
  page: () => Promise<ReactNode>,
  language: Language = "en",
) {
  request.language = language;
  try {
    return renderWithTexts(await page(), language);
  } finally {
    request.language = "en";
  }
}
