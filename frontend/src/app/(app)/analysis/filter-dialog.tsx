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
import { FieldGroup } from "@/components/ui/field";
import type { Filters } from "@/spendings/filters";
import { pathOfPeriod, type Period } from "@/spendings/period";
import { ChoiceField, type Choice } from "../choice-field";

type Props = {
  /** Stays the same with other filters. */
  period: Period;
  /** Those in the address. */
  filters: Filters;
  /** In the order to offer them, with the one for spendings without a category. */
  categories: Choice[];
  /** In the order to offer them. */
  members: Choice[];
};

/** A button that opens a dialog to choose the filters. Applying puts them in the address, where the page reads them. */
export function FilterDialog({ period, filters, categories, members }: Props) {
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
      pathOfPeriod("/analysis", period, {
        // In the order on offer, whatever the order of the taps. Leaves out unknown IDs of the address,
        // which the dialog can't show.
        categories: chosenOf(categories, chosen.categories),
        members: chosenOf(members, chosen.members),
      }),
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
        render={<Button variant="outline" size="lg" className="self-start" />}
      >
        {t("filters.title")}
      </DialogTrigger>
      {/* Only the choices scroll, so that the buttons stay in reach. */}
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto]">
        <DialogHeader>
          <DialogTitle>{t("filters.title")}</DialogTitle>
        </DialogHeader>
        {/* The padding leaves room for the focus ring, which would be cut off. */}
        <FieldGroup className="-mx-4 w-auto overflow-y-auto px-4 py-1">
          <ChoiceField
            label={t("spendingForm.category")}
            choices={categories}
            chosen={chosen.categories}
            onChange={(categories) => setChosen({ ...chosen, categories })}
            multiple
          />
          <ChoiceField
            label={t("spendingForm.paidBy")}
            choices={members}
            chosen={chosen.members}
            onChange={(members) => setChosen({ ...chosen, members })}
            multiple
          />
        </FieldGroup>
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

function chosenOf(choices: Choice[], chosen: string[]): string[] {
  return choices.map(({ id }) => id).filter((id) => chosen.includes(id));
}
