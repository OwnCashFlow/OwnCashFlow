"use client";

import { withFilters } from "@/entries/filters";
import { useChosenFilters } from "../chosen-filters";
import { ShowMoreLink } from "../show-more-link";

/** Leads to the same list with up to this many entries. */
export function ShowMore({ limit }: { limit: number }) {
  const { chosen, path } = useChosenFilters();

  return (
    <ShowMoreLink href={withFilters(`${path}&limit=${limit}`, chosen)} />
  );
}
