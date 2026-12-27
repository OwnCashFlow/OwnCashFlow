"use client";

import { startTransition, useOptimistic } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { CategoryKind } from "@/categories/kind";
import { AddCategory } from "./add-category";

const CHOICES = [
  { kind: "SPENDING", href: "/categories", label: "spendings" },
  { kind: "INCOME", href: "/categories?kind=income", label: "income" },
] as const;

/** The title, Add, and the choice of the kind. Add follows a click on the choice before its categories arrive. */
export function CategoryHeader({
  householdId,
  kind,
}: {
  householdId: string;
  /** The one in the address. */
  kind: CategoryKind;
}) {
  const t = useTranslations("categories");
  const router = useRouter();
  const [chosen, setChosen] = useOptimistic(kind);

  return (
    <>
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
        {/* The key closes an open dialog when Back changes the kind, which nobody can correct later. */}
        <AddCategory key={chosen} householdId={householdId} kind={chosen} />
      </header>
      <ToggleGroup
        aria-label={t("kind")}
        value={[chosen]}
        variant="outline"
        size="lg"
        spacing={0}
        className="w-full"
      >
        {CHOICES.map(({ kind: choice, href, label }) => (
          <ToggleGroupItem
            key={choice}
            value={choice}
            className="flex-1"
            nativeButton={false}
            render={
              <Link
                href={href}
                onNavigate={(event) => {
                  event.preventDefault();
                  startTransition(() => {
                    setChosen(choice);
                    router.push(href);
                  });
                }}
              />
            }
          >
            {t(label)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </>
  );
}
