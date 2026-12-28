"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { withFilters } from "@/entries/filters";
import { cn } from "@/lib/utils";
import { useChosenFilters } from "../chosen-filters";

/** Leads to the same list with up to this many entries. */
export function ShowMore({ limit }: { limit: number }) {
  const t = useTranslations("entries");
  const { chosen, path } = useChosenFilters();

  return (
    // In the address, so that Back from an entry returns to the same list. Replaces the shorter list,
    // so that Back from here doesn't go through all of them.
    <Link
      href={withFilters(`${path}&limit=${limit}`, chosen)}
      replace
      scroll={false}
      prefetch={false}
      // Without cn, the transparent border of all buttons wins.
      className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
    >
      {t("showMore")}
    </Link>
  );
}
