"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { confirmLogNotice } from "@/log/actions";

export function ConfirmForm({ householdId }: { householdId: string }) {
  const t = useTranslations("logNotice");
  const [state, action, pending] = useActionState(
    confirmLogNotice.bind(null, householdId),
    {},
  );

  return (
    <form action={action} className="flex flex-col gap-3">
      <Button type="submit" size="lg" disabled={pending}>
        {t("confirm")}
      </Button>
      {state.error && !pending && (
        <Alert variant="destructive" lang="en">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
    </form>
  );
}
