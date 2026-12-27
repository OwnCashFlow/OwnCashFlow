import { useLocale, useTranslations } from "next-intl";
import type { EntryResponse } from "@/api/generated";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { formatEntryAmount } from "@/entries/format";

type Props = {
  /** The new entry. */
  entry: EntryResponse;
  baseCurrency: string;
};

/** Says what was saved, so that a wrong type, category or amount is noticed. */
export function AddedAlert({ entry, baseCurrency }: Props) {
  const language = useLocale();
  const t = useTranslations("addedAlert");
  const tList = useTranslations("entries");

  return (
    <Alert role="status">
      <AlertDescription className="wrap-anywhere">
        {t("added", {
          what:
            entry.category?.name ?? entry.note ?? tList("noCategory"),
          type: entry.type,
          amount: formatEntryAmount(
            entry.type,
            entry.baseAmount,
            baseCurrency,
            language,
          ),
        })}
      </AlertDescription>
    </Alert>
  );
}
