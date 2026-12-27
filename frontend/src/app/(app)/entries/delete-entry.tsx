"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { useTranslations } from "next-intl";
import type { EntryResponse } from "@/api/generated";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { deleteEntry } from "@/entries/actions";
import { monthOf } from "@/entries/month";
import { useRefreshOnLeaving } from "./use-refresh-on-leaving";

/** A button that asks before it deletes the entry. */
export function DeleteEntry({
  householdId,
  entry,
}: {
  householdId: string;
  entry: EntryResponse;
}) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const refreshOnLeaving = useRefreshOnLeaving();

  function perform() {
    startTransition(async () => {
      refreshOnLeaving.current = false;
      const { error } = await deleteEntry(
        householdId,
        entry.id,
        monthOf(entry.date),
      ).catch((error) => {
        // Next.js redirects by throwing.
        unstable_rethrow(error);
        return {
          error:
            "The connection failed. The entry may have been deleted anyway. You can safely try again.",
        };
      });
      // Deleting returns only after a failure.
      refreshOnLeaving.current = true;
      startTransition(() => setError(error));
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="destructive"
        size="lg"
        onClick={() => {
          setError(undefined);
          setOpen(true);
        }}
      >
        {t("deleteEntry.label")}
      </Button>
      <AlertDialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!pending) {
            setOpen(nextOpen);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t(`deleteEntry.title.${entry.type}`)}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteEntry.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error && !pending && (
            <Alert variant="destructive" lang="en">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel size="lg" disabled={pending}>
              {t("dialog.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              size="lg"
              variant="destructive"
              disabled={pending}
              onClick={perform}
            >
              {t("deleteEntry.label")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
