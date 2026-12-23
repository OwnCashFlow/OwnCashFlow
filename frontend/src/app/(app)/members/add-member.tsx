"use client";

import { startTransition, useActionState, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { addMember, type AddMemberState } from "@/household/actions";
import { TemporaryPassword } from "./temporary-password";

const EMPTY: AddMemberState = { displayName: "", username: "" };

/** A button that opens a dialog, which first asks for the new member and then shows the temporary password. */
export function AddMember() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(
    (_previous: AddMemberState, form: FormData | "reset") =>
      form === "reset" ? EMPTY : addMember(form),
    EMPTY,
  );
  // Closing now would lose the password, which can't be shown again. Only Done closes the dialog then.
  const mustStay = pending || state.added !== undefined;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen || !mustStay) {
          setOpen(nextOpen);
        }
      }}
      onOpenChangeComplete={(nowOpen) => {
        if (!nowOpen) {
          startTransition(() => action("reset"));
        }
      }}
    >
      <DialogTrigger render={<Button size="lg" />}>Add member</DialogTrigger>
      <DialogContent showCloseButton={!mustStay}>
        {state.added ? (
          <TemporaryPassword
            displayName={state.added.member.displayName}
            username={state.added.member.username}
            password={state.added.temporaryPassword}
            onDone={() => setOpen(false)}
          />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Add member</DialogTitle>
              <DialogDescription>
                You get a temporary password to pass on.
              </DialogDescription>
            </DialogHeader>
            <form action={action}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="display-name">Name</FieldLabel>
                  <Input
                    id="display-name"
                    name="displayName"
                    autoComplete="off"
                    maxLength={50}
                    required
                    defaultValue={state.displayName}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="username">Username</FieldLabel>
                  <Input
                    id="username"
                    name="username"
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-describedby="username-rule"
                    required
                    defaultValue={state.username}
                  />
                  <FieldDescription id="username-rule">
                    For signing in. It can&apos;t be changed later.
                  </FieldDescription>
                </Field>
                <Button type="submit" size="lg" disabled={pending}>
                  Add
                </Button>
                {state.error && !pending && (
                  <Alert variant="destructive">
                    <AlertDescription>{state.error}</AlertDescription>
                  </Alert>
                )}
              </FieldGroup>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
