import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { chooseLanguage } from "./actions";
import { LANGUAGES, type Language } from "./language";

/** Changes the language where there is no menu. A form, so that it works before the scripts have loaded. */
export function LanguageButtons() {
  const t = useTranslations("language");
  const current = useLocale();

  return (
    <form
      role="group"
      aria-label={t("label")}
      className="flex justify-center gap-2"
    >
      {(Object.keys(LANGUAGES) as Language[]).map((language) => (
        <Button
          key={language}
          type="submit"
          size="lg"
          variant={language === current ? "secondary" : "ghost"}
          aria-pressed={language === current}
          lang={language}
          formAction={chooseLanguage.bind(null, language)}
        >
          {LANGUAGES[language]}
        </Button>
      ))}
    </form>
  );
}
