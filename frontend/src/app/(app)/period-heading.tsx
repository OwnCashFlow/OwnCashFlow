import { ChevronLeftIcon, ChevronRightIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

type Target = { href: string; label: string };

type Props = {
  title: string;
  /** Without one, there is no arrow. */
  previous?: Target;
  next?: Target;
};

/** The period a page shows, between the arrows to the ones before and after it. */
export function PeriodHeading({ title, previous, next }: Props) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Arrow target={previous} icon={ChevronLeftIcon} />
      <h1 className="text-lg font-semibold">{title}</h1>
      <Arrow target={next} icon={ChevronRightIcon} />
    </div>
  );
}

function Arrow({ target, icon: Icon }: { target?: Target; icon: LucideIcon }) {
  if (!target) {
    // Keeps the title in the middle.
    return <span className="size-9" />;
  }
  return (
    <Link
      href={target.href}
      aria-label={target.label}
      className={buttonVariants({ variant: "outline", size: "icon-lg" })}
    >
      <Icon />
    </Link>
  );
}
