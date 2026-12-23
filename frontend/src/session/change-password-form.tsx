"use client";

import { useActionState } from "react";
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
  askCurrent = false,
}: {
  username: string;
  askCurrent?: boolean;
}) {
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
                  Current password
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
              <FieldLabel htmlFor="new-password">New password</FieldLabel>
              <Input
                id="new-password"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                aria-describedby="new-password-rule"
                required
              />
              <FieldDescription id="new-password-rule">
                At least 12 characters
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="repeated-password">
                Repeat new password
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
              {askCurrent ? "Change password" : "Save"}
            </Button>
            {state.changed && !pending && (
              <Alert role="status">
                <AlertDescription>
                  Your password is changed. You are signed out on all other
                  devices.
                </AlertDescription>
              </Alert>
            )}
            {state.error && !pending && (
              <Alert variant="destructive">
                <AlertDescription>{state.error}</AlertDescription>
              </Alert>
            )}
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
