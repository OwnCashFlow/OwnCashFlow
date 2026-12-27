import { getLocale, getTranslations } from "next-intl/server";
import { requireSession } from "@/session/session";
import { loadForm } from "../load-form";
import { EntryForm } from "../entry-form";

export default async function AddEntryPage() {
  const { user, household } = await requireSession();
  const form = await loadForm(household, await getLocale());
  const t = await getTranslations("entryForm");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-8">
      <h1 className="text-3xl font-semibold tracking-tight">{t("addTitle")}</h1>
      <EntryForm {...form} userId={user.id} />
    </main>
  );
}
