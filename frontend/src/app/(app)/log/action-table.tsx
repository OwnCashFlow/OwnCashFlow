import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { ActionResponse } from "@/api/generated";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDayAndTime } from "@/entries/format";
import { ActionDetails } from "./action-details";
import { ActionTitle } from "./action-title";

type Props = {
  actions: ActionResponse[];
  baseCurrency: string;
  timeZone: string;
};

/** The actions on a PC. A click anywhere in a row opens the entry, if there is one that still exists. */
export function ActionTable({ actions, baseCurrency, timeZone }: Props) {
  const language = useLocale();
  const t = useTranslations("log");

  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="w-44">{t("time")}</TableHead>
          <TableHead className="w-[14%]">{t("member")}</TableHead>
          <TableHead className="w-1/5">{t("action")}</TableHead>
          <TableHead>{t("details")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="[&_td]:align-top">
        {actions.map((action) => {
          const { id, actor, entry, happenedAt } = action;
          const time = formatDayAndTime(happenedAt, language, timeZone);
          return (
            <TableRow
              key={id}
              className={entry?.exists ? "relative" : "hover:bg-transparent"}
            >
              <TableCell className="tabular-nums">
                {entry?.exists ? (
                  // Stretched over the whole row.
                  <Link
                    href={`/entries/${entry.id}`}
                    prefetch={false}
                    className="outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
                  >
                    {time}
                  </Link>
                ) : (
                  time
                )}
              </TableCell>
              <TableCell className="wrap-anywhere whitespace-normal">
                {actor?.displayName ?? t("server")}
              </TableCell>
              <TableCell className="whitespace-normal">
                <ActionTitle action={action} />
              </TableCell>
              <TableCell>
                <ActionDetails
                  action={action}
                  baseCurrency={baseCurrency}
                  timeZone={timeZone}
                />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
