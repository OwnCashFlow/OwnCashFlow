import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { SpendingResponse } from "@/api/generated";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import { formatAmount, formatDay } from "@/spendings/format";

type Props = {
  spending: SpendingResponse;
  baseCurrency: string;
  /** For lists that aren't grouped by day. The note then gets a line of its own. */
  showDay?: boolean;
};

/** A spending in a list, with the original amount below the converted one. Tapping it opens it for editing. */
export function SpendingItem({ spending, baseCurrency, showDay }: Props) {
  const language = useLocale();
  const { note } = spending;
  const t = useTranslations("spendings");

  return (
    <div role="listitem">
      <Item
        variant="outline"
        className="flex-nowrap items-start"
        // Most entries are never opened, so nothing is loaded ahead.
        render={<Link href={`/spendings/${spending.id}`} prefetch={false} />}
      >
        {/* Lets long names wrap instead of pushing the amount out. */}
        <ItemContent className="min-w-0">
          <ItemTitle className="line-clamp-none text-base wrap-anywhere">
            {spending.category?.name ?? t("noCategory")}
          </ItemTitle>
          <ItemDescription className="wrap-anywhere">
            {spending.paidBy.displayName}
            {showDay && ` · ${formatDay(spending.spentOn, language)}`}
            {!showDay && note && ` · ${note}`}
          </ItemDescription>
          {showDay && note && (
            <ItemDescription className="wrap-anywhere">{note}</ItemDescription>
          )}
        </ItemContent>
        <div className="flex flex-col items-end gap-1 whitespace-nowrap tabular-nums">
          <span className="text-base font-medium">
            {formatAmount(spending.baseAmount, baseCurrency, language)}
          </span>
          {spending.currency !== baseCurrency && (
            <span className="text-muted-foreground">
              {formatAmount(spending.amount, spending.currency, language)}
            </span>
          )}
        </div>
      </Item>
    </div>
  );
}
