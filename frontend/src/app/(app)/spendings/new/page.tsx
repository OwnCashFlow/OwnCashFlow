import { getLocale, getTranslations } from "next-intl/server";
import { fetchCategories } from "@/categories/categories";
import { fetchMembers } from "@/household/members";
import { requireSession } from "@/session/session";
import { SpendingForm } from "./spending-form";

export default async function AddSpendingPage() {
  const { user, household } = await requireSession();
  const language = await getLocale();
  const [categories, members] = await Promise.all([
    fetchCategories(language),
    fetchMembers(language),
  ]);
  const t = await getTranslations("spendingForm");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-8">
      <h1 className="text-3xl font-semibold tracking-tight">{t("addTitle")}</h1>
      <SpendingForm
        currency={household.baseCurrency}
        categories={categories.filter(({ archived }) => !archived)}
        members={members.filter(({ active }) => active)}
        userId={user.id}
      />
    </main>
  );
}
