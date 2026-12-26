import { useLocale, useTranslations } from "next-intl";
import type { SpendingResponse } from "@/api/generated";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { formatAmount } from "@/spendings/format";

type Props = {
  /** The new spending. */
  spending: SpendingResponse;
  baseCurrency: string;
};

/** Says what was saved, so that a wrong category or amount is noticed. */
export function AddedAlert({ spending, baseCurrency }: Props) {
  const language = useLocale();
  const t = useTranslations("addedAlert");
  const tList = useTranslations("spendings");

  return (
    <Alert role="status">
      <AlertDescription className="wrap-anywhere">
        {t("added", {
          what:
            spending.category?.name ?? spending.note ?? tList("noCategory"),
          amount: formatAmount(spending.baseAmount, baseCurrency, language),
        })}
      </AlertDescription>
    </Alert>
  );
}
