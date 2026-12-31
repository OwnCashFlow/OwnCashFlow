"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useCopy } from "../use-copy";

/** Shows new recovery codes for the only time. The text around them explains what they are for. */
export function RecoveryCodes({
  codes,
  onDone,
}: {
  codes: string[];
  onDone: () => void;
}) {
  const t = useTranslations();
  const { ref, copy, result } = useCopy<HTMLUListElement>(codes.join("\n"));

  return (
    <>
      <ul
        ref={ref}
        className="grid justify-center gap-x-4 gap-y-1 font-mono text-sm sm:grid-cols-[auto_auto]"
      >
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <Button variant="outline" size="lg" onClick={copy}>
        {t("twoFactor.recoveryCodes.copyAll")}
      </Button>
      <p role="status" className="text-sm text-muted-foreground empty:hidden">
        {result && t(`copy.${result}`)}
      </p>
      <Button size="lg" onClick={onDone}>
        {t("twoFactor.recoveryCodes.done")}
      </Button>
    </>
  );
}
