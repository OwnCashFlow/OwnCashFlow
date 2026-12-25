"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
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
export function AddMember({ householdId }: { householdId: string }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState(EMPTY);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  // Closing now would lose the password, which can't be shown again. Only Done closes the dialog then.
  const mustStay = pending || state.added !== undefined;

  function openEmpty() {
    setState(EMPTY);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    // After an error too, because the member may have been added.
    if (state.added || state.error) {
      router.refresh();
    }
  }

  function submit(form: FormData) {
    startTransition(async () => {
      const result = await addMember(householdId, form).catch(
        (error): AddMemberState => {
          // Next.js redirects by throwing.
          unstable_rethrow(error);
          return {
            displayName: String(form.get("displayName") ?? ""),
            username: String(form.get("username") ?? ""),
            error:
              "The connection failed. The member may have been added anyway, so check the list before you try again.",
          };
        },
      );
      startTransition(() => setState(result));
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          openEmpty();
        } else if (!mustStay) {
          close();
        }
      }}
    >
      <DialogTrigger render={<Button size="lg" />}>
        {t("addMember.title")}
      </DialogTrigger>
      <DialogContent showCloseButton={!mustStay}>
        {state.added ? (
          <TemporaryPassword
            displayName={state.added.member.displayName}
            username={state.added.member.username}
            password={state.added.temporaryPassword}
            onDone={close}
          />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{t("addMember.title")}</DialogTitle>
              <DialogDescription>
                {t("addMember.description")}
              </DialogDescription>
            </DialogHeader>
            <form action={submit}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="display-name">
                    {t("addMember.name")}
                  </FieldLabel>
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
                  <FieldLabel htmlFor="username">
                    {t("signIn.username")}
                  </FieldLabel>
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
                    {t("addMember.usernameRule")}
                  </FieldDescription>
                </Field>
                <Button type="submit" size="lg" disabled={pending}>
                  {t("addMember.submit")}
                </Button>
                {state.error && !pending && (
                  <Alert variant="destructive" lang="en">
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
