import { useLocale, useTranslations } from "next-intl";
import type { ActionResponse } from "@/api/generated";
import { formatDayAndTime } from "@/entries/format";
import { EntryDetails } from "./entry-details";
import { LabelledValues } from "./labelled-values";

type Props = {
  action: ActionResponse;
  baseCurrency: string;
  timeZone: string;
};

/** What an action concerned, with the values from that time. A sign-in, for example, has none. */
export function ActionDetails({ action, baseCurrency, timeZone }: Props) {
  const language = useLocale();
  const t = useTranslations();
  const { entry, category, member, household, backup } = action;

  if (entry) {
    return <EntryDetails entry={entry} baseCurrency={baseCurrency} />;
  }
  if (category) {
    const { old: before, new: after } = category;
    return (
      <LabelledValues
        rows={[
          [
            t("log.fields.category"),
            before ? `${before.name} → ${after.name}` : after.name,
          ],
          [
            t("log.fields.type"),
            t(
              after.kind === "INCOME"
                ? "categories.income"
                : "categories.spendings",
            ),
          ],
        ]}
      />
    );
  }
  if (member) {
    const { old: before, new: after } = member;
    return (
      <LabelledValues
        rows={[
          [
            t("log.fields.member"),
            before
              ? `${before.displayName} → ${after.displayName}`
              : after.displayName,
          ],
          [t("signIn.username"), after.username],
        ]}
      />
    );
  }
  if (household) {
    return (
      <LabelledValues
        rows={[
          [t("log.fields.household"), household.new.name],
          [t("setup.baseCurrency"), household.new.baseCurrency],
        ]}
      />
    );
  }
  if (backup) {
    return (
      <LabelledValues
        rows={[
          [
            t("log.fields.backupMade"),
            formatDayAndTime(backup.new.takenAt, language, timeZone),
          ],
        ]}
      />
    );
  }
  return null;
}
