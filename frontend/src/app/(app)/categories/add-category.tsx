"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { addCategory } from "@/categories/actions";
import { CategoryDialog } from "./category-dialog";

/** A button that opens the dialog for a new category. */
export function AddCategory({ householdId }: { householdId: string }) {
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
        title={t("addTitle")}
        submitLabel={t("add")}
        save={(name) => addCategory(householdId, name)}
      />
    </>
  );
}
