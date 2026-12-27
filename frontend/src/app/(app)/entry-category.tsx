import { useTranslations } from "next-intl";
import type { EntryResponse } from "@/api/generated";

/** The category of an entry in a list, or that it has none. Also says when the entry is a refund. */
export function EntryCategory({ entry }: { entry: EntryResponse }) {
  const t = useTranslations("entries");

  return (
    <>
      {entry.category?.name ?? t("noCategory")}
      {entry.type === "REFUND" && ` · ${t("refund")}`}
    </>
  );
}
