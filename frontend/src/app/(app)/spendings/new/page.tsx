import { getLocale, getTranslations } from "next-intl/server";
import { requireSession } from "@/session/session";
import { loadForm } from "../load-form";
import { SpendingForm } from "../spending-form";

export default async function AddSpendingPage() {
  const { user, household } = await requireSession();
  const form = await loadForm(household.baseCurrency, await getLocale());
  const t = await getTranslations("spendingForm");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-8">
      <h1 className="text-3xl font-semibold tracking-tight">{t("addTitle")}</h1>
      <SpendingForm {...form} userId={user.id} />
    </main>
  );
}
