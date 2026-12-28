"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import type { CategoryKind } from "@/categories/kind";
import { withFilters } from "@/entries/filters";
import { useChosenFilters } from "./chosen-filters";

type Props = Omit<ComponentProps<typeof Link>, "href"> & {
  /** Where it leads, without filters. */
  href: string;
};

/** A link to another address of the same page. A filter clicked just after it applies there. */
export function FollowedLink({ href, ...props }: Props) {
  const { chosen, openPath } = useChosenFilters();

  return (
    <Link
      {...props}
      href={withFilters(href, chosen)}
      onNavigate={(event) => {
        event.preventDefault();
        openPath(href);
      }}
    />
  );
}

type CategoryLinkProps = Props & {
  category: string;
  /** Of the category. Another one may have been clicked just before, whose categories are still loading. */
  kind: CategoryKind;
};

/** A link to the entries of one category. Keeps the members, also one clicked just before, whose results are still loading. */
export function CategoryLink({
  href,
  category,
  kind,
  ...props
}: CategoryLinkProps) {
  const { chosen } = useChosenFilters();
  const filters = { ...chosen, kind, categories: [category] };

  return <Link {...props} href={withFilters(href, filters)} />;
}
