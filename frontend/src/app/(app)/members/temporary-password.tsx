"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Props = {
  displayName: string;
  username: string;
  password: string;
  onDone: () => void;
};

/** The content of a dialog that shows a temporary password for the only time. */
export function TemporaryPassword({
  displayName,
  username,
  password,
  onDone,
}: Props) {
  const t = useTranslations();
  const passwordRef = useRef<HTMLElement>(null);
  const [copyResult, setCopyResult] = useState<"copied" | "copyYourself">();

  async function copy() {
    try {
      // Browsers offer no clipboard to pages opened over plain HTTP. That throws here too.
      await navigator.clipboard.writeText(password);
      setCopyResult("copied");
    } catch {
      if (passwordRef.current) {
        window.getSelection()?.selectAllChildren(passwordRef.current);
      }
      setCopyResult("copyYourself");
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="leading-snug wrap-anywhere">
          {t("temporaryPassword.title", { name: displayName })}
        </DialogTitle>
        <DialogDescription className="wrap-anywhere">
          {t("temporaryPassword.description", { name: displayName })}
        </DialogDescription>
      </DialogHeader>
      {/* On phones the labels are above the values, so that the password stays on one line in every language. */}
      <dl className="grid gap-x-4 text-base sm:grid-cols-[auto_1fr] sm:gap-y-2">
        <dt className="text-muted-foreground">{t("signIn.username")}</dt>
        <dd className="mb-2 min-w-0 wrap-anywhere sm:mb-0">{username}</dd>
        <dt className="text-muted-foreground">{t("signIn.password")}</dt>
        <dd className="min-w-0">
          <code ref={passwordRef} className="select-all">
            {password}
          </code>
        </dd>
      </dl>
      <Button variant="outline" size="lg" onClick={copy}>
        {t("temporaryPassword.copy")}
      </Button>
      <p role="status" className="text-muted-foreground empty:hidden">
        {copyResult && t(`temporaryPassword.${copyResult}`)}
      </p>
      <Button size="lg" onClick={onDone}>
        {t("temporaryPassword.done")}
      </Button>
    </>
  );
}
