import { createTranslator } from "next-intl";
import type { Language } from "@/i18n/language";
import { en } from "@/messages/en";
import { uk } from "@/messages/uk";

/** Stands in for next-intl/server in tests, see vitest.config.mts. renderPage() sets the language. */
export const request: { language: Language } = { language: "en" };

export async function getLocale() {
  return request.language;
}

export async function getTranslations(namespace?: keyof typeof en) {
  return createTranslator({
    locale: request.language,
    messages: { en, uk }[request.language],
    namespace,
  });
}
