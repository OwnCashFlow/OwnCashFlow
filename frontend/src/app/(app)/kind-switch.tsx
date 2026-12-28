"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { withFilters } from "@/entries/filters";
import { useChosenFilters } from "./chosen-filters";

const CHOICES = [
  { kind: undefined, label: "all" },
  { kind: "SPENDING", label: "spendings" },
  { kind: "INCOME", label: "income" },
] as const;

type Props = {
  /** Offers both kinds together too. Without it, the page starts with the spendings. */
  withAll?: boolean;
};

/**
 * Chooses between spendings with their refunds and income. Keeps the period and the members. Without "All", the
 * filters offer only the categories of one kind, so another kind removes the chosen ones.
 */
export function KindSwitch({ withAll = false }: Props) {
  const t = useTranslations("entries");
  const { chosen, path, choose } = useChosenFilters();
  const shown = chosen.kind ?? (withAll ? undefined : "SPENDING");
  const choices = CHOICES.filter(({ kind }) => withAll || kind).map(
    ({ kind, label }) => ({
      kind,
      label,
      // The kind already shown leads to the same address, so that Back has no step that changes nothing.
      filters:
        kind === shown
          ? chosen
          : {
              ...chosen,
              kind,
              categories: withAll ? chosen.categories : [],
            },
    }),
  );

  return (
    <ToggleGroup
      aria-label={t("kind")}
      value={[shown ?? "ALL"]}
      variant="outline"
      size="lg"
      spacing={0}
      className="w-full"
    >
      {choices.map(({ kind, label, filters }) => (
        <ToggleGroupItem
          key={label}
          value={kind ?? "ALL"}
          className="flex-1"
          nativeButton={false}
          render={
            <Link
              href={withFilters(path, filters)}
              onNavigate={(event) => {
                event.preventDefault();
                choose(filters, "push");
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
