import { getLocale, getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { fetchCurrencies } from "@/household/currencies";
import { signOut } from "@/session/actions";
import { requireSession } from "@/session/session";
import { SetupForm } from "./setup-form";

export default async function SetupPage() {
  await requireSession("/setup");
  const currencies = await fetchCurrencies(await getLocale());
  const t = await getTranslations();

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center gap-6 p-4">
      <h1 className="text-3xl font-semibold tracking-tight">
        {t("setup.title")}
      </h1>
      <SetupForm currencies={currencies} />
      <form action={signOut}>
        <Button type="submit" variant="outline" size="lg" className="w-full">
          {t("menu.signOut")}
        </Button>
      </form>
    </main>
  );
}
