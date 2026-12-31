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
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import {
  renewRecoveryCodes,
  turnOffTwoFactor,
  type ManageTwoFactorResult,
} from "@/session/two-factor-actions";
import { PasswordField } from "./password-field";
import { RecoveryCodes } from "./recovery-codes";

type Action = "newCodes" | "turnOff";

/** The buttons while two-factor sign-in is on, and the dialog in which both ask for the password. */
export function TwoFactorActions({ username }: { username: string }) {
  const t = useTranslations("twoFactor");
  const [action, setAction] = useState<Action>("newCodes");
  // Separate from the content, which stays visible while the dialog fades out.
  const [open, setOpen] = useState(false);
  const [{ recoveryCodes, error }, setResult] = useState<ManageTwoFactorResult>(
    {},
  );
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  // Closing now would lose the codes, which can't be shown again. Only Done closes the dialog then.
  const mustStay = pending || recoveryCodes !== undefined;

  function choose(chosen: Action) {
    setAction(chosen);
    setResult({});
    setOpen(true);
  }

  function close() {
    setOpen(false);
    // After an error too, because the change may have been made anyway.
    router.refresh();
  }

  function submit(form: FormData) {
    startTransition(async () => {
      const send = action === "turnOff" ? turnOffTwoFactor : renewRecoveryCodes;
      const result = await send(form).catch((failure): ManageTwoFactorResult => {
        // Next.js redirects by throwing.
        unstable_rethrow(failure);
        return {
          error:
            "The connection failed. The change may have been made anyway. You can safely try again.",
        };
      });
      startTransition(() => {
        setResult(result);
        if (!result.recoveryCodes && !result.error) {
          close();
        }
      });
    });
  }

  return (
    <>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button variant="outline" size="lg" onClick={() => choose("newCodes")}>
          {t("newCodes.label")}
        </Button>
        <Button variant="outline" size="lg" onClick={() => choose("turnOff")}>
          {t("turnOff.label")}
        </Button>
      </div>

      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (nextOpen || mustStay) {
            return;
          }
          if (error) {
            close();
          } else {
            setOpen(false);
          }
        }}
      >
        {/* Scrolls on short screens, such as a phone held sideways: Done has to stay within reach. */}
        <DialogContent
          showCloseButton={!mustStay}
          className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
        >
          {recoveryCodes ? (
            <>
              <DialogHeader>
                <DialogTitle>{t("recoveryCodes.title")}</DialogTitle>
                <DialogDescription>
                  {t("recoveryCodes.description", {
                    count: recoveryCodes.length,
                  })}
                </DialogDescription>
              </DialogHeader>
              <RecoveryCodes codes={recoveryCodes} onDone={close} />
            </>
          ) : (
            <>
              <DialogHeader>
                {/* Leaves room for the button that closes the dialog. */}
                <DialogTitle className="pr-8 leading-snug">
                  {t(action === "turnOff" ? "turnOff.title" : "newCodes.label")}
                </DialogTitle>
                <DialogDescription>
                  {t(`${action}.description`)}
                </DialogDescription>
              </DialogHeader>
              <form action={submit}>
                <FieldGroup>
                  <PasswordField username={username} />
                  <Button
                    type="submit"
                    size="lg"
                    variant={action === "turnOff" ? "destructive" : "default"}
                    disabled={pending}
                  >
                    {t(`${action}.label`)}
                  </Button>
                  {error && !pending && (
                    <Alert variant="destructive" lang="en">
                      <AlertDescription>{error}</AlertDescription>
                    </Alert>
                  )}
                </FieldGroup>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
