"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { changeName } from "@/session/actions";

export function NameForm({ displayName }: { displayName: string }) {
  const t = useTranslations("account");
  const [state, action, pending] = useActionState(changeName, { displayName });

  return (
    <Card>
      <CardContent>
        <form action={action}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="display-name">{t("name")}</FieldLabel>
              <div className="flex gap-2">
                <Input
                  id="display-name"
                  name="displayName"
                  autoComplete="given-name"
                  maxLength={50}
                  required
                  defaultValue={state.displayName}
                />
                <Button type="submit" disabled={pending}>
                  {t("save")}
                </Button>
              </div>
            </Field>
            {state.saved && !pending && (
              <Alert role="status">
                <AlertDescription>{t("saved")}</AlertDescription>
              </Alert>
            )}
            {state.error && !pending && (
              <Alert variant="destructive" lang="en">
                <AlertDescription>{state.error}</AlertDescription>
              </Alert>
            )}
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
