import Link from "next/link";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Below a list, leads to the same page with a longer one. */
export function ShowMoreLink({ href }: { href: string }) {
  const t = useTranslations("entries");

  return (
    // In the address, so that Back from an entry returns to the same list. Replaces the shorter list,
    // so that Back from here doesn't go through all of them.
    <Link
      href={href}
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
