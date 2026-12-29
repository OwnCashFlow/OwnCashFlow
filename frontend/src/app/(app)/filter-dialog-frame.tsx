"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type Props = {
  /** That of the page, with the filters. */
  address: string;
  /** The address may have changed, and choices that were not applied are to be forgotten. */
  onOpen: () => void;
  onClear: () => void;
  /** Gets the form with the fields. */
  onApply: (form: HTMLFormElement) => void;
  /** The fields, which scroll by themselves. */
  children: ReactNode;
};

/** Below the width of a PC: a button that opens a dialog with the fields for the filters, which apply together. */
export function FilterDialogFrame({
  address,
  onOpen,
  onClear,
  onApply,
  children,
}: Props) {
  const t = useTranslations("filters");
  const [open, setOpen] = useState(false);
  const [lastAddress, setLastAddress] = useState(address);

  if (address !== lastAddress) {
    // Back can change the address behind the open dialog, whose choices belong to the one before.
    setLastAddress(address);
    setOpen(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          onOpen();
        }
        setOpen(nextOpen);
      }}
    >
      <DialogTrigger
        render={
          <Button
            variant="outline"
            size="lg"
            className="self-start lg:hidden"
          />
        }
      >
        {t("title")}
      </DialogTrigger>
      {/* Only the choices scroll, so that the buttons stay in reach. */}
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto]">
        {/* Leaves the layout to the dialog. */}
        <form
          className="contents"
          onSubmit={(event) => {
            event.preventDefault();
            setOpen(false);
            onApply(event.currentTarget);
          }}
        >
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
          </DialogHeader>
          {children}
          <DialogFooter className="flex-row justify-between sm:justify-between">
            <Button variant="outline" size="lg" onClick={onClear}>
              {t("clear")}
            </Button>
            <Button type="submit" size="lg">
              {t("apply")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
