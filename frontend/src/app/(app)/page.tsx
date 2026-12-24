import { PlusIcon } from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { requireSession } from "@/session/session";
import { formatAmount, formatDay } from "@/spendings/format";
import { fetchRecentSpendings } from "@/spendings/spendings";
import { AddedMessage } from "./added-message";

type Props = {
  /** The ID of the spending that was just added. */
  searchParams: Promise<{ added?: string | string[] }>;
};

export default async function HomePage({ searchParams }: Props) {
  const { household } = await requireSession();
  const spendings = await fetchRecentSpendings();
  const { added: addedId } = await searchParams;
  const added = spendings.find(({ id }) => id === addedId);
  const language = await getLocale();
  const t = await getTranslations("home");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-8">
      {added && (
        <AddedMessage key={added.id} id={added.id}>
          {t("added", {
            what: added.category?.name ?? added.note ?? t("noCategory"),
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
        className={buttonVariants({ size: "lg", className: "h-12 text-base" })}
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
            <Item
              key={spending.id}
              variant="outline"
              role="listitem"
              className="flex-nowrap items-start"
            >
              {/* Lets long names wrap instead of pushing the amount out. */}
              <ItemContent className="min-w-0">
                <ItemTitle className="line-clamp-none text-base wrap-anywhere">
                  {spending.category?.name ?? t("noCategory")}
                </ItemTitle>
                <ItemDescription className="wrap-anywhere">
                  {spending.paidBy.displayName} ·{" "}
                  {formatDay(spending.spentOn, language)}
                </ItemDescription>
                {spending.note && (
                  <ItemDescription className="wrap-anywhere">
                    {spending.note}
                  </ItemDescription>
                )}
              </ItemContent>
              <div className="flex flex-col items-end gap-1 whitespace-nowrap tabular-nums">
                <span className="text-base font-medium">
                  {formatAmount(
                    spending.baseAmount,
                    household.baseCurrency,
                    language,
                  )}
                </span>
                {spending.currency !== household.baseCurrency && (
                  <span className="text-muted-foreground">
                    {formatAmount(spending.amount, spending.currency, language)}
                  </span>
                )}
              </div>
            </Item>
          ))}
        </ItemGroup>
      </section>
    </main>
  );
}
