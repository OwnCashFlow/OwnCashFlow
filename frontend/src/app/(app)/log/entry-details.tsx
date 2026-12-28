import { useLocale, useTranslations } from "next-intl";
import type { EntryActionResponse, EntryValues } from "@/api/generated";
import { formatDay, formatEntryAmount, formatNumber } from "@/entries/format";
import { changedFields, type EntryField } from "@/log/changed-fields";
import { LabelledValues } from "./labelled-values";

type Props = {
  entry: EntryActionResponse;
  baseCurrency: string;
};

/** What an action did to an entry: the old and new values that differ, or all values of an added or deleted entry. */
export function EntryDetails({ entry, baseCurrency }: Props) {
  const language = useLocale();
  const t = useTranslations();
  const { old: before, new: after } = entry;
  const values = after ?? before;
  if (!values) {
    return null;
  }

  /** Undefined if the entry has no such value. */
  function text(of: EntryValues, field: EntryField): string | undefined {
    switch (field) {
      case "type":
        return t(`entryForm.types.${of.type}`);
      case "date":
        return formatDay(of.date, language, true);
      case "amount":
        return formatEntryAmount(of.type, of.amount, of.currency, language);
      case "rate": {
        if (of.currency === baseCurrency) {
          return undefined;
        }
        const [from, to] =
          of.rateDirection === "TO_BASE"
            ? [of.currency, baseCurrency]
            : [baseCurrency, of.currency];
        return t("log.rate", {
          from,
          to,
          rate: formatNumber(of.exchangeRate, language),
        });
      }
      case "converted":
        return formatEntryAmount(of.type, of.baseAmount, baseCurrency, language);
      case "category":
        return of.category?.name;
      case "member":
        return of.member.displayName;
      case "note":
        return of.note ?? undefined;
    }
  }

  return (
    <div className="flex flex-col gap-1 wrap-anywhere whitespace-normal">
      <div className="font-medium">
        {values.category?.name ?? t("entries.noCategory")} ·{" "}
        {text(values, "amount")}
      </div>
      {before && after ? (
        <LabelledValues
          rows={changedFields(before, after, baseCurrency).map((field) => [
            t(`log.fields.${field}`),
            `${text(before, field) ?? t("log.none")} → ${text(after, field) ?? t("log.none")}`,
          ])}
        />
      ) : (
        <>
          {values.currency !== baseCurrency && (
            <div className="text-muted-foreground">
              {text(values, "converted")} · {text(values, "rate")}
            </div>
          )}
          <div className="text-muted-foreground">
            {[
              text(values, "date"),
              text(values, "member"),
              text(values, "note"),
            ]
              .filter(Boolean)
              .join(" · ")}
          </div>
        </>
      )}
    </div>
  );
}
