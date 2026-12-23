import type { Messages } from "@/messages/en";
import type { Language } from "./language";

// Makes the type check find misspelled keys and languages.
declare module "next-intl" {
  interface AppConfig {
    Locale: Language;
    Messages: Messages;
  }
}
