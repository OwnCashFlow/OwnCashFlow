"use client";

import { startTransition, useActionState } from "react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { signIn } from "@/session/actions";

type Step = "password" | "app-code" | "recovery-code";

/** The password stays in the browser until the code is entered. The server never sends it back. */
type SignInState = {
  step: Step;
  username: string;
  password: string;
  error?: string;
};

/** Sends the form of the current step, or goes to another step without asking the server. */
async function proceed(
  { step, username, password }: SignInState,
  next: FormData | Step,
): Promise<SignInState> {
  if (typeof next === "string") {
    return {
      step: next,
      username,
      password: next === "password" ? "" : password,
    };
  }
  if (step !== "password") {
    next.set("username", username);
    next.set("password", password);
  }
  const { codeRequired, ...result } = await signIn(next);
  if (!codeRequired) {
    return { ...result, step: "password", password: "" };
  }
  return {
    ...result,
    step: step === "password" ? "app-code" : step,
    password: String(next.get("password")),
  };
}

export function SignInForm() {
  const t = useTranslations("signIn");
  const [state, action, pending] = useActionState(proceed, {
    step: "password",
    username: "",
    password: "",
  });
  const goTo = (step: Step) => startTransition(() => action(step));

  return (
    <Card>
      <CardContent>
        <form action={action}>
          <FieldGroup>
            {state.step === "password" ? (
              <PasswordFields username={state.username} />
            ) : (
              // The key empties the field when the other kind of code is chosen.
              <CodeField key={state.step} recovery={state.step === "recovery-code"} />
            )}
            <Button type="submit" size="lg" disabled={pending}>
              {t("submit")}
            </Button>
            {state.error && !pending && (
              // Error messages are only in English for now.
              <Alert variant="destructive" lang="en">
                <AlertDescription>{state.error}</AlertDescription>
              </Alert>
            )}
            {state.step !== "password" && (
              <div className="flex flex-wrap justify-between gap-2">
                <Button
                  type="button"
                  size="lg"
                  variant="ghost"
                  disabled={pending}
                  onClick={() => goTo("password")}
                >
                  {t("back")}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  variant="ghost"
                  disabled={pending}
                  onClick={() =>
                    goTo(state.step === "app-code" ? "recovery-code" : "app-code")
                  }
                >
                  {t(state.step === "app-code" ? "useRecoveryCode" : "useAppCode")}
                </Button>
              </div>
            )}
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}

function PasswordFields({ username }: { username: string }) {
  const t = useTranslations("signIn");
  return (
    <>
      <Field>
        <FieldLabel htmlFor="username">{t("username")}</FieldLabel>
        <Input
          id="username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          defaultValue={username}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="password">{t("password")}</FieldLabel>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </Field>
    </>
  );
}

/** Appears after a click, so it takes the focus: the code can be typed right away. */
function CodeField({ recovery }: { recovery: boolean }) {
  const t = useTranslations("signIn");
  return (
    <Field>
      <FieldLabel htmlFor="code">
        {t(recovery ? "recoveryCode" : "appCode")}
      </FieldLabel>
      <Input
        id="code"
        name="code"
        inputMode={recovery ? "text" : "numeric"}
        autoComplete={recovery ? "off" : "one-time-code"}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        required
        autoFocus
      />
    </Field>
  );
}
