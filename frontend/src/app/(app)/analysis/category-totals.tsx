import { useLocale, useTranslations } from "next-intl";
import type { CategoryTotalResponse } from "@/api/generated";
import type { CategoryKind } from "@/categories/kind";
import {
  Item,
  ItemContent,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { NO_CATEGORY } from "@/entries/filters";
import { formatAmount, formatPercentage } from "@/entries/format";
import { pathOfPeriod, type Period } from "@/entries/period";
import { CategoryLink } from "../filtered-link";

type Props = {
  /** In the order of the backend, largest first. */
  totals: CategoryTotalResponse[];
  /** Of all these categories. */
  kind: CategoryKind;
  period: Period;
  baseCurrency: string;
};

/**
 * Each category with its amount, and with its percentage and a bar of that width if the backend sent one: refunds can
 * make a category negative. Tapping it opens its entries.
 */
export function CategoryTotals({ totals, kind, period, baseCurrency }: Props) {
  const language = useLocale();
  const t = useTranslations();

  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-medium text-muted-foreground">
        {t("analysis.byCategory")}
      </h2>
      <ItemGroup className="gap-2">
        {totals.map(({ category, amount, share }) => (
          <div key={category?.id ?? NO_CATEGORY} role="listitem">
            <Item
              className="px-0"
              render={
                <CategoryLink
                  href={pathOfPeriod("/entries", period)}
                  category={category?.id ?? NO_CATEGORY}
                  kind={kind}
                  // Most categories are never opened, so nothing is loaded ahead.
                  prefetch={false}
                />
              }
            >
              {/* Lets long names wrap instead of pushing the amount out. */}
              <ItemContent className="min-w-0">
                <div className="flex items-start justify-between gap-2 text-base">
                  <ItemTitle className="line-clamp-none min-w-0 text-base wrap-anywhere">
                    {category?.name ?? t("entries.noCategory")}
                  </ItemTitle>
                  <span className="font-medium whitespace-nowrap tabular-nums">
                    {formatAmount(amount, baseCurrency, language)}
                  </span>
                </div>
                {share && (
                  <div className="flex items-center gap-2">
                    <div
                      aria-hidden
                      className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${share}%` }}
                      />
                    </div>
                    <span className="w-14 text-right text-muted-foreground tabular-nums">
                      {formatPercentage(share, language)}
                    </span>
                  </div>
                )}
              </ItemContent>
            </Item>
          </div>
        ))}
      </ItemGroup>
    </section>
  );
}
