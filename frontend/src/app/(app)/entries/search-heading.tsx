"use client";

import { useTranslations } from "next-intl";
import { withFilters } from "@/entries/filters";
import { useChosenFilters } from "../chosen-filters";
import { FilterLine } from "../filter-line";

/** Names the search in place of the period, and leads back to that period. Keeps the kind and the filters. */
export function SearchHeading({ search }: { search: string }) {
  const t = useTranslations("search");
  const { chosen, path, choose } = useChosenFilters();
  const without = { ...chosen, search: undefined };

  return (
    <FilterLine
      names={t("heading", { text: search })}
      isHeading
      removeLabel={t("remove")}
      hrefWithout={withFilters(path, without)}
      onRemove={() => choose(without, "push")}
    />
  );
}
