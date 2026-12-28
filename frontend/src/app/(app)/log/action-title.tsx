import { useTranslations } from "next-intl";
import type { ActionResponse } from "@/api/generated";

/** What was done, such as "Spending changed". An entry that became another type has the new one. */
export function ActionTitle({ action }: { action: ActionResponse }) {
  const t = useTranslations("log");

  switch (action.type) {
    case "ENTRY_ADDED":
    case "ENTRY_CHANGED":
    case "ENTRY_DELETED": {
      const values = action.entry?.new ?? action.entry?.old;
      return values && t(`actions.${action.type}.${values.type}`);
    }
    default:
      return t(`actions.${action.type}`);
  }
}
