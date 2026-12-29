import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

type Props = {
  onClear: () => void;
  /** The fields, which scroll by themselves. */
  children: ReactNode;
};

/** The place for the filters beside the results on a PC. */
export function FilterPanelFrame({ onClear, children }: Props) {
  const t = useTranslations("filters");

  return (
    // Stays in view while the results scroll. If it is higher than the window, only the choices scroll,
    // so that the button stays in reach.
    <aside
      aria-label={t("title")}
      className="sticky top-0 hidden max-h-dvh w-60 shrink-0 flex-col gap-6 self-start py-8 lg:flex"
    >
      {children}
      <Button
        variant="outline"
        size="lg"
        className="self-start"
        onClick={onClear}
      >
        {t("clear")}
      </Button>
    </aside>
  );
}
