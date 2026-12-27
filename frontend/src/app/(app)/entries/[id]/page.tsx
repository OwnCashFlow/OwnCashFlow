import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { fetchEntry } from "@/entries/entries";
import { requireSession } from "@/session/session";
import { loadForm } from "../load-form";
import { EntryForm } from "../entry-form";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditEntryPage({ params }: Props) {
  const { user, household } = await requireSession();
  const { id } = await params;
  const entry = (await fetchEntry(household.id, id)) ?? notFound();
  const form = await loadForm(
    household,
    await getLocale(),
    entry,
  );
  const t = await getTranslations("entryForm");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-8">
      <h1 className="text-3xl font-semibold tracking-tight">
        {t("editTitle")}
      </h1>
      <EntryForm {...form} userId={user.id} entry={entry} />
    </main>
  );
}
