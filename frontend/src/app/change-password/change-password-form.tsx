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
import { changePassword } from "@/session/actions";

export function ChangePasswordForm({ username }: { username: string }) {
  const [state, action, pending] = useActionState(changePassword, {});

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
              Save
            </Button>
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
