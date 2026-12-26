"use client";

import { startTransition, useOptimistic } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { withFilters, type Filters } from "@/spendings/filters";
import { FilterFields, offeredOnly, type FilterChoices } from "./filter-fields";

type Props = {
  /** The address of the page without filters, which stays the same with others. */
  path: string;
  /** Those in the address. */
  filters: Filters;
  choices: FilterChoices;
};

/** The filters beside the results on a PC. Each click puts them in the address at once, where the page reads them. */
export function FilterPanel({ path, filters, choices }: Props) {
  const t = useTranslations("filters");
  const router = useRouter();
  // Shows a click while its results load, and otherwise always the filters of the address.
  const [chosen, setChosen] = useOptimistic(filters);

  function apply(next: Filters) {
    startTransition(() => {
      setChosen(next);
      // Replaces the address, so that Back leaves the page instead of undoing each click.
      router.replace(withFilters(path, offeredOnly(choices, next)), {
        scroll: false,
      });
    });
  }

  return (
    // Stays in view while the results scroll. If it is higher than the window, only the choices scroll,
    // so that the button stays in reach.
    <aside
      aria-label={t("title")}
      className="sticky top-0 hidden max-h-dvh w-60 shrink-0 flex-col gap-6 self-start py-8 lg:flex"
    >
      <FilterFields choices={choices} chosen={chosen} onChange={apply} />
      <Button
        variant="outline"
        size="lg"
        className="self-start"
        onClick={() => apply({ categories: [], members: [] })}
      >
        {t("clear")}
      </Button>
    </aside>
  );
}
