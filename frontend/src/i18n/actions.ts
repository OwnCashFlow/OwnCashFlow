"use server";

import { setCookie } from "@/lib/cookies";
import { isLanguage, LANGUAGE_COOKIE, type Language } from "./language";
import { isTimeZone, TIME_ZONE_COOKIE } from "./time-zone";

/** Also for people who are not signed in. Next.js then sends the current page again, in the new language. */
export async function chooseLanguage(language: Language) {
  // The type is not checked at runtime, and anyone can call the action with any value.
  if (isLanguage(language)) {
    await setCookie(LANGUAGE_COOKIE, language);
  }
}

/** Next.js then sends the current page again, with the times in this time zone. */
export async function rememberTimeZone(timeZone: string) {
  // Anyone can call the action with any value.
  if (isTimeZone(timeZone)) {
    await setCookie(TIME_ZONE_COOKIE, timeZone);
  }
}
