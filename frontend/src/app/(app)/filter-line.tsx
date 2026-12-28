import { XIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  /** What the chosen filters are called. */
  names: string;
  /** Whether the names are the heading of the page. */
  isHeading?: boolean;
  /** What the button does, for screen readers. */
  removeLabel?: string;
  /** The same page and period without filters. */
  hrefWithout: string;
  /** Goes there in place of the link, for a page that keeps track of its filters. */
  onRemove?: () => void;
};

/** Says that a page shows only some of the entries, and leads to all of them. */
export function FilterLine({
  names,
  isHeading,
  removeLabel,
  hrefWithout,
  onRemove,
}: Props) {
  const t = useTranslations("filters");

  return (
    <div className="flex items-center justify-between gap-2">
      {isHeading ? (
        <h1 className="min-w-0 text-lg font-semibold wrap-anywhere">{names}</h1>
      ) : (
        <p className="min-w-0 font-medium wrap-anywhere">{names}</p>
      )}
      <Link
        href={hrefWithout}
        // Its address changes with the open years of the table, which must not load anything.
        prefetch={false}
        onNavigate={
          onRemove &&
          ((event) => {
            event.preventDefault();
            onRemove();
          })
        }
        aria-label={removeLabel ?? t("remove")}
        // Without cn, the transparent border of all buttons wins.
        className={cn(buttonVariants({ variant: "outline", size: "icon-lg" }))}
      >
        <XIcon />
      </Link>
    </div>
  );
}
