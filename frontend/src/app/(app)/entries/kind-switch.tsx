"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { withFilters } from "@/entries/filters";
import { useChosenFilters } from "../chosen-filters";

const CHOICES = [
  { kind: undefined, label: "all" },
  { kind: "SPENDING", label: "spendings" },
  { kind: "INCOME", label: "income" },
] as const;

/** Limits the list to spendings with their refunds, or to income. Keeps the period and the other filters. */
export function KindSwitch() {
  const t = useTranslations("entries");
  const { chosen, path, choose } = useChosenFilters();

  return (
    <ToggleGroup
      aria-label={t("kind")}
      value={[chosen.kind ?? "ALL"]}
      variant="outline"
      size="lg"
      spacing={0}
      className="w-full"
    >
      {CHOICES.map(({ kind, label }) => (
        <ToggleGroupItem
          key={label}
          value={kind ?? "ALL"}
          className="flex-1"
          nativeButton={false}
          render={
            <Link
              href={withFilters(path, { ...chosen, kind })}
              onNavigate={(event) => {
                event.preventDefault();
                choose({ ...chosen, kind }, "push");
              }}
            />
          }
        >
          {t(label)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
