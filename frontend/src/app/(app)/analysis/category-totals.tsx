import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { CategoryTotalResponse } from "@/api/generated";
import {
  Item,
  ItemContent,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { NO_CATEGORY, type Filters } from "@/spendings/filters";
import { formatAmount, formatPercentage } from "@/spendings/format";
import { pathOfPeriod, type Period } from "@/spendings/period";

type Props = {
  /** In the order of the backend, largest first. */
  totals: CategoryTotalResponse[];
  period: Period;
  filters: Filters;
  baseCurrency: string;
};

/** Each category with its amount, its percentage of the total and a bar of that width. Tapping it opens its spendings. */
export function CategoryTotals({
  totals,
  period,
  filters,
  baseCurrency,
}: Props) {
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
                <Link
                  href={pathOfPeriod("/spendings", period, {
                    ...filters,
                    categories: [category?.id ?? NO_CATEGORY],
                  })}
                  // Most categories are never opened, so nothing is loaded ahead.
                  prefetch={false}
                />
              }
            >
              {/* Lets long names wrap instead of pushing the amount out. */}
              <ItemContent className="min-w-0">
                <div className="flex items-start justify-between gap-2 text-base">
                  <ItemTitle className="line-clamp-none min-w-0 text-base wrap-anywhere">
                    {category?.name ?? t("spendings.noCategory")}
                  </ItemTitle>
                  <span className="font-medium whitespace-nowrap tabular-nums">
                    {formatAmount(amount, baseCurrency, language)}
                  </span>
                </div>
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
              </ItemContent>
            </Item>
          </div>
        ))}
      </ItemGroup>
    </section>
  );
}
