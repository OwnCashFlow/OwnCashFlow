"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { changePassword, replaceTemporaryPassword } from "./actions";

/** Asks for the current password too, unless the person has to replace a temporary one. */
export function ChangePasswordForm({
  username,
  minPasswordLength,
  askCurrent = false,
}: {
  username: string;
  minPasswordLength: number;
  askCurrent?: boolean;
}) {
  const t = useTranslations("password");
  const [state, action, pending] = useActionState(
    askCurrent ? changePassword : replaceTemporaryPassword,
    {},
  );

  return (
    <Card>
      <CardContent>
        <form action={action}>
          {/* Tells password managers which account the new password belongs to. */}
          <input
            type="text"
            autoComplete="username"
            value={username}
            readOnly
            hidden
          />
          <FieldGroup>
            {askCurrent && (
              <Field>
                <FieldLabel htmlFor="current-password">
                  {t("current")}
                </FieldLabel>
                <Input
                  id="current-password"
                  name="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </Field>
            )}
            <Field>
              <FieldLabel htmlFor="new-password">{t("new")}</FieldLabel>
              <Input
                id="new-password"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                aria-describedby="new-password-rule"
                required
              />
              <FieldDescription id="new-password-rule">
                {t("rule", { count: minPasswordLength })}
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="repeated-password">
                {t("repeat")}
              </FieldLabel>
              <Input
                id="repeated-password"
                name="repeatedPassword"
                type="password"
                autoComplete="new-password"
                required
              />
            </Field>
            <Button type="submit" size="lg" disabled={pending}>
              {askCurrent ? t("change") : t("save")}
            </Button>
            {state.changed && !pending && (
              <Alert role="status">
                <AlertDescription>{t("changed")}</AlertDescription>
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
