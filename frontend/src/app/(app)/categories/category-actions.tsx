"use client";

import { useState, useTransition } from "react";
import { EllipsisVerticalIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { Category } from "@/api/generated";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { renameCategory, setCategoryArchived } from "@/categories/actions";
import { attempt, CategoryDialog } from "./category-dialog";

/** The menu of a category, with the dialog to rename it. */
export function CategoryActions({
  householdId,
  category,
}: {
  householdId: string;
  category: Category;
}) {
  const t = useTranslations("categories");
  // Separate from the error, which stays visible while its dialog fades out.
  const [open, setOpen] = useState<"rename" | "error">();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  /** Can be undone in the same menu, so it needs no confirmation. */
  function toggleArchived() {
    startTransition(async () => {
      const result = await attempt(() =>
        setCategoryArchived(householdId, category.id, !category.archived),
      );
      startTransition(() => {
        if (result.error) {
          setError(result.error);
          setOpen("error");
        } else {
          router.refresh();
        }
      });
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={pending}
          render={
            <Button
              variant="ghost"
              size="icon-lg"
              aria-label={t("actionsFor", { name: category.name })}
            />
          }
        >
          <EllipsisVerticalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem
            className="py-2 text-base"
            onClick={() => setOpen("rename")}
          >
            {t("rename")}
          </DropdownMenuItem>
          <DropdownMenuItem className="py-2 text-base" onClick={toggleArchived}>
            {category.archived ? t("restore") : t("archive")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <CategoryDialog
        open={open === "rename"}
        onClose={() => setOpen(undefined)}
        title={t("renameTitle")}
        submitLabel={t("save")}
        name={category.name}
        save={(name) => renameCategory(householdId, category.id, name)}
      />

      <Dialog
        open={open === "error"}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setOpen(undefined);
            // The change may have been made anyway.
            router.refresh();
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            {/* Leaves room for the button that closes the dialog. */}
            <DialogTitle className="pr-8 leading-snug wrap-anywhere">
              {category.name}
            </DialogTitle>
          </DialogHeader>
          <Alert variant="destructive" lang="en">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        </DialogContent>
      </Dialog>
    </>
  );
}
