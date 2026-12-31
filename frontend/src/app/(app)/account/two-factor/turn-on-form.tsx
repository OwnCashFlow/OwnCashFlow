"use client";

import { useActionState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { unstable_rethrow, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "cn";
import type { SecretResponse } from "@/api/generated";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  confirmTwoFactor,
  startTwoFactor,
} from "@/session/two-factor-actions";
import { useCopy } from "../../use-copy";
import { PasswordField } from "../password-field";
import { RecoveryCodes } from "../recovery-codes";

/** The secret and the recovery codes exist only here, in the memory of the page. */
type TurnOnState = {
  /** Set once the password was right. */
  account?: SecretResponse;
  /** Set once a code was right, so two-factor sign-in is on. */
  recoveryCodes?: string[];
  error?: string;
};

/** Sends the form of the current step. */
async function proceed(
  { account }: TurnOnState,
  form: FormData,
): Promise<TurnOnState> {
  try {
    if (!account) {
      const { started, error } = await startTwoFactor(form);
      return { account: started, error };
    }
    const { recoveryCodes, startAgain, error } = await confirmTwoFactor(form);
    return { account: startAgain ? undefined : account, recoveryCodes, error };
  } catch (failure) {
    // Next.js redirects by throwing.
    unstable_rethrow(failure);
    return {
      account,
      error: account
        ? "The connection failed. If trying again leads to the sign-in page, two-factor sign-in is on: sign in with a code from the app, then create new recovery codes on the account page."
        : "The connection failed. Try again.",
    };
  }
}

export function TurnOnForm({ username }: { username: string }) {
  const t = useTranslations("twoFactor");
  const [{ account, recoveryCodes, error }, action, pending] = useActionState(
    proceed,
    {},
  );
  const router = useRouter();

  if (recoveryCodes) {
    return (
      <>
        <StepHeading key="done">{t("done.title")}</StepHeading>
        <Card>
          <CardContent className="flex flex-col gap-4">
            <p>{t("recoveryCodes.description", { count: recoveryCodes.length })}</p>
            <RecoveryCodes
              codes={recoveryCodes}
              onDone={() => router.push("/account")}
            />
            <p className="text-sm text-muted-foreground">{t("done.signedOut")}</p>
          </CardContent>
        </Card>
      </>
    );
  }
  return (
    <>
      {account ? (
        <StepHeading key="app">{t("app.title")}</StepHeading>
      ) : (
        <h1 className={HEADING}>{t("start.title")}</h1>
      )}
      <Card>
        <CardContent>
          <form action={action}>
            <FieldGroup>
              {account ? (
                <>
                  <AccountForApp account={account} />
                  <Field>
                    <FieldLabel htmlFor="code">{t("app.code")}</FieldLabel>
                    <Input
                      id="code"
                      name="code"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                    />
                  </Field>
                </>
              ) : (
                <>
                  <p>{t("start.description")}</p>
                  <PasswordField username={username} />
                </>
              )}
              <Button type="submit" size="lg" disabled={pending}>
                {t(account ? "turnOn" : "start.submit")}
              </Button>
              {error && !pending && (
                <Alert variant="destructive" lang="en">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </>
  );
}

const HEADING = "text-2xl font-semibold tracking-tight outline-none";

/** Takes the focus: the button of the step before is gone, and the new step should be read from its start. */
function StepHeading({ children }: { children: string }) {
  return (
    <h1 ref={focus} tabIndex={-1} className={HEADING}>
      {children}
    </h1>
  );
}

function focus(element: HTMLElement | null) {
  element?.focus();
}

/** Three ways to get the secret into the app. A phone can't scan its own screen, so there the link comes first. */
function AccountForApp({ account }: { account: SecretResponse }) {
  const t = useTranslations();
  const { ref, copy, result } = useCopy<HTMLElement>(account.secret);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 sm:order-1">
        <p>{t("twoFactor.app.sameDevice")}</p>
        <a
          href={account.uri}
          className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
        >
          {t("twoFactor.app.open")}
        </a>
      </div>
      <div className="flex flex-col gap-2">
        <p>{t("twoFactor.app.otherDevice")}</p>
        {/* White with a margin also in dark mode, because many apps can't read an inverted code. */}
        <QRCodeSVG
          value={account.uri}
          size={200}
          marginSize={4}
          title={t("twoFactor.app.qrCode")}
          className="self-center rounded-lg"
        />
      </div>
      <div className="flex flex-col gap-2 sm:order-2">
        <p>{t("twoFactor.app.byHand")}</p>
        {/* The gaps are only margins, so that a selected key is copied without spaces. */}
        <code ref={ref} className="select-all">
          {account.secret.match(/.{1,4}/g)?.map((group, index) => (
            <span key={index} className="mr-2 inline-block">
              {group}
            </span>
          ))}
        </code>
        <Button type="button" variant="outline" size="lg" onClick={copy}>
          {t("twoFactor.app.copyKey")}
        </Button>
        <p role="status" className="text-sm text-muted-foreground empty:hidden">
          {result && t(`copy.${result}`)}
        </p>
      </div>
    </div>
  );
}
