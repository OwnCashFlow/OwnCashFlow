"use server";

import { redirect } from "next/navigation";
import { backendOptions } from "@/api/backend";
import * as api from "@/api/generated";
import { setCookie } from "@/lib/cookies";
import { SESSION_COOKIE, SESSION_HEADER, sessionHeaders } from "./session";

export type StartTwoFactorResult = {
  started?: api.SecretResponse;
  error?: string;
};

/** Asks for a secret for the authenticator app. Nothing is turned on yet. */
export async function startTwoFactor(
  form: FormData,
): Promise<StartTwoFactorResult> {
  const { data, error, response } = await api.startTwoFactor({
    ...backendOptions(),
    headers: await sessionHeaders(),
    body: { password: passwordFrom(form) },
  });
  return data
    ? { started: data }
    : { error: refusal("Starting two-factor sign-in", response, error) };
}

export type ConfirmTwoFactorResult = {
  recoveryCodes?: string[];
  /** The secret can't be used any more, so the person needs a new one. */
  startAgain?: boolean;
  error?: string;
};

/** Turns it on if the code is right. The backend then ends all sessions and starts a new one for this browser. */
export async function confirmTwoFactor(
  form: FormData,
): Promise<ConfirmTwoFactorResult> {
  const { data, error, response } = await api.confirmTwoFactor({
    ...backendOptions(),
    headers: await sessionHeaders(),
    body: { code: String(form.get("code") ?? "") },
  });
  const sessionId = response?.headers.get(SESSION_HEADER);
  if (data && sessionId) {
    await setCookie(SESSION_COOKIE, sessionId);
    return { recoveryCodes: data.recoveryCodes };
  }
  // Starting again lifts this block.
  if (response?.status === 429) {
    return {
      startAgain: true,
      error:
        "Too many wrong codes. Check the clocks of the phone and the server, then start again. Delete the account that you just added to the app.",
    };
  }
  return {
    startAgain: response?.status === 409,
    error: refusal(
      "Turning on two-factor sign-in",
      response,
      error,
      // The answer may have been lost after the change, which has then ended the session.
      "The server is unavailable. If trying again leads to the sign-in page, two-factor sign-in is on: sign in with a code from the app, then create new recovery codes on the account page.",
    ),
  };
}

export type ManageTwoFactorResult = {
  recoveryCodes?: string[];
  error?: string;
};

export async function renewRecoveryCodes(
  form: FormData,
): Promise<ManageTwoFactorResult> {
  const { data, error, response } = await api.renewRecoveryCodes({
    ...backendOptions(),
    headers: await sessionHeaders(),
    body: { password: passwordFrom(form) },
  });
  return data
    ? { recoveryCodes: data.recoveryCodes }
    : {
        error: refusal(
          "Creating new recovery codes",
          response,
          error,
          "The server is unavailable. The old recovery codes may no longer work, so try again in a moment.",
        ),
      };
}

export async function turnOffTwoFactor(
  form: FormData,
): Promise<ManageTwoFactorResult> {
  const { error, response } = await api.turnOffTwoFactor({
    ...backendOptions(),
    headers: await sessionHeaders(),
    body: { password: passwordFrom(form) },
  });
  return response?.ok
    ? {}
    : { error: refusal("Turning off two-factor sign-in", response, error) };
}

function passwordFrom(form: FormData) {
  return String(form.get("password") ?? "");
}

/** Says why the backend didn't do it. Leads to the sign-in page when the session has ended. */
function refusal(
  attempt: string,
  response: Response | undefined,
  error: { detail?: string } | undefined,
  unavailable = "The server is unavailable. Try again in a moment.",
): string {
  if (response?.status === 401) {
    redirect("/sign-in");
  }
  // The backend knows the rules, and its reason is written for people.
  if ((response?.status === 400 || response?.status === 409) && error?.detail) {
    return error.detail;
  }
  if (response?.status === 429) {
    return "Too many wrong passwords. Try again later.";
  }
  console.error(`${attempt} at the backend failed:`, response?.status, error);
  return unavailable;
}
