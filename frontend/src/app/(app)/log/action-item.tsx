import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { ActionResponse } from "@/api/generated";
import { Item, ItemContent, ItemTitle } from "@/components/ui/item";
import { formatTime } from "@/entries/format";
import { ActionDetails } from "./action-details";
import { ActionTitle } from "./action-title";

type Props = {
  action: ActionResponse;
  baseCurrency: string;
  timeZone: string;
};

/** An action on a phone, below its day. Tapping it opens the entry, if there is one that still exists. */
export function ActionItem({ action, baseCurrency, timeZone }: Props) {
  const language = useLocale();
  const t = useTranslations("log");
  const { actor, entry, happenedAt } = action;

  return (
    <div role="listitem">
      <Item
        variant="outline"
        render={
          entry?.exists ? (
            <Link href={`/entries/${entry.id}`} prefetch={false} />
          ) : undefined
        }
      >
        {/* Lets long names and notes wrap instead of widening the page. */}
        <ItemContent className="min-w-0">
          <div className="flex items-start justify-between gap-4">
            <ItemTitle className="line-clamp-none text-base">
              <ActionTitle action={action} />
            </ItemTitle>
            <span className="text-muted-foreground tabular-nums">
              {formatTime(happenedAt, language, timeZone)}
            </span>
          </div>
          <div className="text-muted-foreground wrap-anywhere">
            {actor?.displayName ?? t("server")}
          </div>
          <ActionDetails
            action={action}
            baseCurrency={baseCurrency}
            timeZone={timeZone}
          />
        </ItemContent>
      </Item>
    </div>
  );
}
