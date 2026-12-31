"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCopy } from "../use-copy";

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
  const { ref, copy, result } = useCopy<HTMLElement>(password);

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
          <code ref={ref} className="select-all">
            {password}
          </code>
        </dd>
      </dl>
      <Button variant="outline" size="lg" onClick={copy}>
        {t("temporaryPassword.copy")}
      </Button>
      <p role="status" className="text-muted-foreground empty:hidden">
        {result && t(`copy.${result}`)}
      </p>
      <Button size="lg" onClick={onDone}>
        {t("temporaryPassword.done")}
      </Button>
    </>
  );
}
