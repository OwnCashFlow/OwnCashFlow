import { ChevronLeftIcon, ChevronRightIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { ComponentType, ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Filters } from "@/spendings/filters";
import { formatPeriod } from "@/spendings/format";
import {
  nextPeriod,
  pathOfPeriod,
  previousPeriod,
  type Period,
  type PeriodPage,
} from "@/spendings/period";

type Props = {
  /** Where the arrows lead. */
  page: PeriodPage;
  period: Period;
  /** The arrows keep them. */
  filters?: Filters;
  /** What the arrows are, for a page whose links add the filters themselves. */
  link?: ArrowLink;
};

type ArrowLink = ComponentType<{
  href: string;
  "aria-label": string;
  className: string;
  children: ReactNode;
}>;

/** The period a page shows, between the arrows to the ones before and after it. A custom range has no arrows. */
export function PeriodHeading({ page, period, filters, link = Link }: Props) {
  const language = useLocale();
  const t = useTranslations("period");
  const isYear = period.unit === "year";
  const title = (
    <h1 className="text-center text-lg font-semibold text-balance">
      {formatPeriod(period, language)}
    </h1>
  );
  if (period.unit === "custom") {
    // Its two dates need the whole width of a phone.
    return title;
  }
  const href = (to: Period | undefined) => to && pathOfPeriod(page, to, filters);

  return (
    <div className="flex items-center justify-between gap-2">
      <Arrow
        link={link}
        href={href(previousPeriod(period))}
        label={isYear ? t("previousYear") : t("previousMonth")}
        icon={ChevronLeftIcon}
      />
      {title}
      <Arrow
        link={link}
        href={href(nextPeriod(period))}
        label={isYear ? t("nextYear") : t("nextMonth")}
        icon={ChevronRightIcon}
      />
    </div>
  );
}

function Arrow({
  link: LinkComponent,
  href,
  label,
  icon: Icon,
}: {
  link: ArrowLink;
  /** Without one, there is no arrow. */
  href?: string;
  label: string;
  icon: LucideIcon;
}) {
  if (!href) {
    // Keeps the title in the middle.
    return <span className="size-9" />;
  }
  return (
    <LinkComponent
      href={href}
      aria-label={label}
      // Without cn, the transparent border of all buttons wins.
      className={cn(buttonVariants({ variant: "outline", size: "icon-lg" }))}
    >
      <Icon />
    </LinkComponent>
  );
}
