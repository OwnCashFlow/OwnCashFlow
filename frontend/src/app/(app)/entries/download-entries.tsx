"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { withFilters } from "@/entries/filters";
import { useChosenFilters } from "../chosen-filters";

type Props = {
  /** That of the page, with the filters. */
  address: string;
  /** How many entries match it. */
  count: number;
};

/** A button that opens a dialog to download the entries the list is about, also those not on the page, or all of them. */
export function DownloadEntries({ address, count }: Props) {
  const t = useTranslations("download");
  const { chosen, path } = useChosenFilters();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const running = useRef<AbortController>(undefined);
  const chosenAddress = withFilters(path, chosen);
  // After a click whose results are still loading, nobody knows yet how many there are.
  const isCounted = chosenAddress === address;

  function changeOpen(nextOpen: boolean) {
    running.current?.abort();
    setPending(false);
    setFailed(false);
    setOpen(nextOpen);
  }

  async function download(query: string) {
    const controller = new AbortController();
    running.current = controller;
    setPending(true);
    setFailed(false);
    try {
      const isSaved = await saveFile(
        `/entries/export?${query}`,
        controller.signal,
      );
      if (!isSaved) {
        // No longer signed in, or there is a step to do first. Every page leads there.
        window.location.reload();
        return;
      }
      changeOpen(false);
    } catch {
      // Closing the dialog also ends here, and by then another download may have started.
      if (!controller.signal.aborted) {
        setPending(false);
        setFailed(true);
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger render={<Button variant="outline" size="lg" />}>
        {t("open")}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {failed && (
          <Alert variant="destructive">
            <AlertDescription>{t("failed")}</AlertDescription>
          </Alert>
        )}
        {(count > 0 || !isCounted) && (
          <Button
            size="lg"
            disabled={pending}
            onClick={() => download(chosenAddress.split("?")[1])}
          >
            {isCounted ? t("these", { count }) : t("theseUncounted")}
          </Button>
        )}
        <Button
          variant="outline"
          size="lg"
          disabled={pending}
          onClick={() => download("all=true")}
        >
          {t("all")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Saves the file only once it is complete, so that a failure leaves no broken one. Throws if it can't be read, and
 * returns false if the server leads to another page instead.
 */
async function saveFile(href: string, signal: AbortSignal): Promise<boolean> {
  const response = await fetch(href, { redirect: "manual", signal });
  if (response.type === "opaqueredirect") {
    return false;
  }
  if (!response.ok) {
    throw new Error(`The server answered with ${response.status}.`);
  }
  const file = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = file;
  link.download =
    /filename="(.+)"/.exec(
      response.headers.get("Content-Disposition") ?? "",
    )?.[1] ?? "entries.xlsx";
  link.click();
  // Some browsers read the file only after the click.
  setTimeout(() => URL.revokeObjectURL(file), 60_000);
  return true;
}
