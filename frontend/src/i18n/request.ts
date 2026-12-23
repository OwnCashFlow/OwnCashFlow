import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { en } from "@/messages/en";
import { uk } from "@/messages/uk";
import { LANGUAGE_COOKIE, pickLanguage } from "./language";

const messages = { en, uk };

/** next-intl calls this once for every request that needs a text or the language. */
export default getRequestConfig(async () => {
  const locale = pickLanguage(
    (await cookies()).get(LANGUAGE_COOKIE)?.value,
    (await headers()).get("Accept-Language"),
  );
  return { locale, messages: messages[locale] };
});
