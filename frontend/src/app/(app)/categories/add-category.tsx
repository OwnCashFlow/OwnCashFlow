"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { addCategory } from "@/categories/actions";
import type { CategoryKind } from "@/categories/kind";
import { CategoryDialog } from "./category-dialog";

/** A button that opens the dialog for a new category of this kind. */
export function AddCategory({
  householdId,
  kind,
}: {
  householdId: string;
  kind: CategoryKind;
}) {
  const t = useTranslations("categories");
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button size="lg" onClick={() => setOpen(true)}>
        {t("add")}
      </Button>
      <CategoryDialog
        open={open}
        onClose={() => setOpen(false)}
        title={t(`addTitle.${kind}`)}
        submitLabel={t("add")}
        save={(name) => addCategory(householdId, kind, name)}
      />
    </>
  );
}
