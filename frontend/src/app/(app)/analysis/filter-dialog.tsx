"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
import type { Filters } from "@/spendings/filters";
import { pathOfPeriod, type Period } from "@/spendings/period";
import { FilterFields, offeredOnly, type FilterChoices } from "./filter-fields";

type Props = {
  /** Stays the same with other filters. */
  period: Period;
  /** Those in the address. */
  filters: Filters;
  choices: FilterChoices;
};

/** Below the width of a PC: a button that opens a dialog to choose the filters. Applying puts them in the address, where the page reads them. */
export function FilterDialog({ period, filters, choices }: Props) {
  const t = useTranslations();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState(filters);
  const address = pathOfPeriod("/analysis", period, filters);
  const [lastAddress, setLastAddress] = useState(address);

  if (address !== lastAddress) {
    // Back can change the address behind the open dialog, whose choices belong to the one before.
    setLastAddress(address);
    setOpen(false);
  }

  function apply() {
    setOpen(false);
    router.push(
      pathOfPeriod("/analysis", period, offeredOnly(choices, chosen)),
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          // The address may have changed, and choices that were not applied are forgotten.
          setChosen(filters);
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
        {t("filters.title")}
      </DialogTrigger>
      {/* Only the choices scroll, so that the buttons stay in reach. */}
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto]">
        <DialogHeader>
          <DialogTitle>{t("filters.title")}</DialogTitle>
        </DialogHeader>
        <FilterFields choices={choices} chosen={chosen} onChange={setChosen} />
        <DialogFooter className="flex-row justify-between sm:justify-between">
          <Button
            variant="outline"
            size="lg"
            onClick={() => setChosen({ categories: [], members: [] })}
          >
            {t("filters.clear")}
          </Button>
          <Button size="lg" onClick={apply}>
            {t("filters.apply")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
