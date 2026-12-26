import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { SpendingResponse } from "@/api/generated";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatAmount, formatDay } from "@/spendings/format";

type Props = {
  spendings: SpendingResponse[];
  baseCurrency: string;
};

/** The spendings on a PC, in the order of the backend. A click anywhere in a row opens it for editing. */
export function SpendingTable({ spendings, baseCurrency }: Props) {
  const language = useLocale();
  const t = useTranslations("spendings");

  return (
    // The note has no width, so it gets the space the others leave. Amounts never wrap: large ones widen
    // their column instead.
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="w-32">{t("date")}</TableHead>
          <TableHead className="w-1/5">{t("category")}</TableHead>
          <TableHead>{t("note")}</TableHead>
          <TableHead className="w-[15%]">{t("paidBy")}</TableHead>
          <TableHead className="w-36 text-right">{t("original")}</TableHead>
          <TableHead className="w-36 text-right">{t("amount")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="[&_td]:align-top">
        {spendings.map((spending) => (
          // The link in it is stretched over the whole row.
          <TableRow key={spending.id} className="relative">
            <TableCell>
              <Link
                href={`/spendings/${spending.id}`}
                // Most entries are never opened, so nothing is loaded ahead.
                prefetch={false}
                className="outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
              >
                {formatDay(spending.spentOn, language, true)}
              </Link>
            </TableCell>
            <TableCell className="font-medium wrap-anywhere whitespace-normal">
              {spending.category?.name ?? t("noCategory")}
            </TableCell>
            <TableCell className="wrap-anywhere whitespace-normal">
              {spending.note}
            </TableCell>
            <TableCell className="wrap-anywhere whitespace-normal">
              {spending.paidBy.displayName}
            </TableCell>
            <TableCell className="text-right text-muted-foreground tabular-nums">
              {spending.currency !== baseCurrency &&
                formatAmount(spending.amount, spending.currency, language)}
            </TableCell>
            <TableCell className="text-right font-medium tabular-nums">
              {formatAmount(spending.baseAmount, baseCurrency, language)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
