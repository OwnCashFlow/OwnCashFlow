import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireSession } from "@/session/session";
import { fetchSpending } from "@/spendings/spendings";
import { loadForm } from "../load-form";
import { SpendingForm } from "../spending-form";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditSpendingPage({ params }: Props) {
  const { user, household } = await requireSession();
  const { id } = await params;
  const spending = (await fetchSpending(household.id, id)) ?? notFound();
  const form = await loadForm(
    household,
    await getLocale(),
    spending,
  );
  const t = await getTranslations("spendingForm");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-8">
      <h1 className="text-3xl font-semibold tracking-tight">
        {t("editTitle")}
      </h1>
      <SpendingForm {...form} userId={user.id} spending={spending} />
    </main>
  );
}
