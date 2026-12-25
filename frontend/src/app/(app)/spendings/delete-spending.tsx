"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { useTranslations } from "next-intl";
import type { SpendingResponse } from "@/api/generated";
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
import { deleteSpending } from "@/spendings/actions";
import { monthOf } from "@/spendings/month";
import { useRefreshOnLeaving } from "./use-refresh-on-leaving";

/** A button that asks before it deletes the spending. */
export function DeleteSpending({
  householdId,
  spending,
}: {
  householdId: string;
  spending: SpendingResponse;
}) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const refreshOnLeaving = useRefreshOnLeaving();

  function perform() {
    startTransition(async () => {
      refreshOnLeaving.current = false;
      const { error } = await deleteSpending(
        householdId,
        spending.id,
        monthOf(spending.spentOn),
      ).catch((error) => {
        // Next.js redirects by throwing.
        unstable_rethrow(error);
        return {
          error:
            "The connection failed. The spending may have been deleted anyway. You can safely try again.",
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
        {t("deleteSpending.label")}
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
            <AlertDialogTitle>{t("deleteSpending.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteSpending.description")}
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
              {t("deleteSpending.label")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
