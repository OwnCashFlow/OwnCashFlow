import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { EntryResponse } from "@/api/generated";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDay, formatEntryAmount } from "@/entries/format";
import { EntryCategory } from "../entry-category";

type Props = {
  entries: EntryResponse[];
  baseCurrency: string;
};

/** The entries on a PC, in the order of the backend. A click anywhere in a row opens it for editing. */
export function EntryTable({ entries, baseCurrency }: Props) {
  const language = useLocale();
  const t = useTranslations("entries");

  return (
    // The note has no width, so it gets the space the others leave. Amounts never wrap: large ones widen
    // their column instead.
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="w-32">{t("date")}</TableHead>
          <TableHead className="w-1/5">{t("category")}</TableHead>
          <TableHead>{t("note")}</TableHead>
          <TableHead className="w-[15%]">{t("member")}</TableHead>
          <TableHead className="w-36 text-right">{t("original")}</TableHead>
          <TableHead className="w-36 text-right">{t("amount")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="[&_td]:align-top">
        {entries.map((entry) => (
          // The link in it is stretched over the whole row.
          <TableRow key={entry.id} className="relative">
            <TableCell>
              <Link
                href={`/entries/${entry.id}`}
                // Most entries are never opened, so nothing is loaded ahead.
                prefetch={false}
                className="outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
              >
                {formatDay(entry.date, language, true)}
              </Link>
            </TableCell>
            <TableCell className="font-medium wrap-anywhere whitespace-normal">
              <EntryCategory entry={entry} />
            </TableCell>
            <TableCell className="wrap-anywhere whitespace-normal">
              {entry.note}
            </TableCell>
            <TableCell className="wrap-anywhere whitespace-normal">
              {entry.member.displayName}
            </TableCell>
            <TableCell className="text-right text-muted-foreground tabular-nums">
              {entry.currency !== baseCurrency &&
                formatEntryAmount(
                  entry.type,
                  entry.amount,
                  entry.currency,
                  language,
                )}
            </TableCell>
            <TableCell className="text-right font-medium tabular-nums">
              {formatEntryAmount(
                entry.type,
                entry.baseAmount,
                baseCurrency,
                language,
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
