import { PlusIcon } from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { ItemGroup } from "@/components/ui/item";
import { cn } from "@/lib/utils";
import { requireSession } from "@/session/session";
import { formatAmount } from "@/spendings/format";
import { fetchRecentSpendings } from "@/spendings/spendings";
import { AddedMessage } from "./added-message";
import { SpendingItem } from "./spending-item";

type Props = {
  /** The ID of the spending that was just added. */
  searchParams: Promise<{ added?: string | string[] }>;
};

export default async function HomePage({ searchParams }: Props) {
  const { household } = await requireSession();
  const spendings = await fetchRecentSpendings(household.id);
  const { added: addedId } = await searchParams;
  const added = spendings.find(({ id }) => id === addedId);
  const language = await getLocale();
  const t = await getTranslations("home");
  const tList = await getTranslations("spendings");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-8">
      {added && (
        <AddedMessage key={added.id} id={added.id}>
          {t("added", {
            what: added.category?.name ?? added.note ?? tList("noCategory"),
            amount: formatAmount(
              added.baseAmount,
              household.baseCurrency,
              language,
            ),
          })}
        </AddedMessage>
      )}
      <Link
        href="/spendings/new"
        // Without cn, the size and border of all buttons can win over the ones chosen here.
        className={cn(buttonVariants({ size: "lg" }), "h-12 text-base")}
      >
        <PlusIcon />
        {t("addSpending")}
      </Link>
      <section className="flex flex-col gap-2">
        <h1 className="text-lg font-semibold">{t("lastAdded")}</h1>
        {spendings.length === 0 && (
          <p className="text-muted-foreground">{t("noSpendings")}</p>
        )}
        <ItemGroup className="gap-2">
          {spendings.map((spending) => (
            <SpendingItem
              key={spending.id}
              spending={spending}
              baseCurrency={household.baseCurrency}
              showDay
            />
          ))}
        </ItemGroup>
        <Link
          href="/spendings"
          className={cn(
            buttonVariants({ variant: "outline", size: "lg" }),
            "h-12 text-base",
          )}
        >
          {t("allSpendings")}
        </Link>
      </section>
    </main>
  );
}
