import { useLocale, useTranslations } from "next-intl";
import type { SummaryResponse } from "@/api/generated";
import { formatAmount } from "@/spendings/format";
import type { Period } from "@/spendings/period";

type Props = {
  summary: SummaryResponse;
  period: Period;
  baseCurrency: string;
};

/** What a period cost and the number of its spendings, or that it has none. */
export function PeriodTotal({ summary, period, baseCurrency }: Props) {
  const language = useLocale();
  const t = useTranslations("period");

  if (summary.count === 0) {
    return <p className="text-muted-foreground">{t(`none.${period.unit}`)}</p>;
  }
  return (
    <div>
      <p className="text-3xl font-semibold wrap-anywhere tabular-nums">
        {formatAmount(summary.total, baseCurrency, language)}
      </p>
      <p className="text-muted-foreground">
        {t("count", { count: summary.count })}
      </p>
    </div>
  );
}
