"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { withFilters } from "@/spendings/filters";
import { useChosenFilters } from "./chosen-filters";

type Props = Omit<ComponentProps<typeof Link>, "href"> & {
  /** Where it leads, without filters. */
  href: string;
  /** Leads to this one instead of the chosen categories. */
  category?: string;
};

/** A link that keeps the filters, also one clicked just before, whose results are still loading. */
export function FilteredLink({ href, category, ...props }: Props) {
  const { chosen } = useChosenFilters();
  const filters =
    category === undefined ? chosen : { ...chosen, categories: [category] };

  return <Link {...props} href={withFilters(href, filters)} />;
}
