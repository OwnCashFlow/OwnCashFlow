import Link from "next/link";
import { useLocale } from "next-intl";
import type { EntryResponse } from "@/api/generated";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import { formatDay, formatEntryAmount } from "@/entries/format";
import { EntryCategory } from "./entry-category";

type Props = {
  entry: EntryResponse;
  baseCurrency: string;
  /** For lists that aren't grouped by day. The note then gets a line of its own. */
  showDay?: boolean;
};

/** An entry in a list, with the original amount below the converted one. Tapping it opens it for editing. */
export function EntryItem({ entry, baseCurrency, showDay }: Props) {
  const language = useLocale();
  const { note } = entry;

  return (
    <div role="listitem">
      <Item
        variant="outline"
        className="flex-nowrap items-start"
        // Most entries are never opened, so nothing is loaded ahead.
        render={<Link href={`/entries/${entry.id}`} prefetch={false} />}
      >
        {/* Lets long names wrap instead of pushing the amount out. */}
        <ItemContent className="min-w-0">
          <ItemTitle className="line-clamp-none text-base wrap-anywhere">
            <EntryCategory entry={entry} />
          </ItemTitle>
          <ItemDescription className="wrap-anywhere">
            {entry.member.displayName}
            {showDay && ` · ${formatDay(entry.date, language)}`}
            {!showDay && note && ` · ${note}`}
          </ItemDescription>
          {showDay && note && (
            <ItemDescription className="wrap-anywhere">{note}</ItemDescription>
          )}
        </ItemContent>
        <div className="flex flex-col items-end gap-1 whitespace-nowrap tabular-nums">
          <span className="text-base font-medium">
            {formatEntryAmount(
              entry.type,
              entry.baseAmount,
              baseCurrency,
              language,
            )}
          </span>
          {entry.currency !== baseCurrency && (
            <span className="text-muted-foreground">
              {formatEntryAmount(
                entry.type,
                entry.amount,
                entry.currency,
                language,
              )}
            </span>
          )}
        </div>
      </Item>
    </div>
  );
}
