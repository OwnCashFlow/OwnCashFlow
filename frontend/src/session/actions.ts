"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { backendOptions } from "@/api/backend";
import * as api from "@/api/generated";
import { SESSION_COOKIE, SESSION_HEADER } from "./session";

// The most that browsers allow. The backend decides when the session ends.
const COOKIE_MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

export type SignInState = { username: string; error?: string };

export async function signIn(
  _previous: SignInState,
  form: FormData,
): Promise<SignInState> {
  // Phone keyboards add a space after a suggested word.
  const username = String(form.get("username") ?? "").trim();
  const password = String(form.get("password") ?? "");

  const cookieStore = await cookies();
  const previousId = cookieStore.get(SESSION_COOKIE)?.value;
  const { error, response } = await api.signIn({
    ...backendOptions(),
    // The backend ends the previous session, whose ID is about to be lost.
    headers: previousId ? { [SESSION_HEADER]: previousId } : {},
    body: { username, password },
  });
  if (response?.status === 401) {
    return { username, error: "Wrong username or password." };
  }
  if (response?.status === 429) {
    return { username, error: "Too many failed attempts. Try again later." };
  }
  const sessionId = response?.ok && response.headers.get(SESSION_HEADER);
  if (!sessionId) {
    console.error("Signing in at the backend failed:", response?.status, error);
    return {
      username,
      error: "The server is unavailable. Try again in a moment.",
    };
  }

  await storeSessionId(sessionId);
  redirect("/");
}

export type ChangePasswordState = { error?: string };

/** Replaces a temporary password. The backend doesn't ask for the current one while a change is required. */
export async function changePassword(
  _previous: ChangePasswordState,
  form: FormData,
): Promise<ChangePasswordState> {
  const newPassword = String(form.get("newPassword") ?? "");
  if (newPassword !== form.get("repeatedPassword")) {
    return { error: "The two passwords are not the same." };
  }

  const currentId = (await cookies()).get(SESSION_COOKIE)?.value;
  const { error, response } = await api.changePassword({
    ...backendOptions(),
    headers: currentId ? { [SESSION_HEADER]: currentId } : {},
    body: { newPassword },
  });
  if (response?.status === 401) {
    redirect("/sign-in");
  }
  // The backend knows the rules, and its reason is written for people.
  if (response?.status === 400 && error?.code && error.detail) {
    return { error: error.detail };
  }
  const sessionId = response?.ok && response.headers.get(SESSION_HEADER);
  if (!sessionId) {
    console.error(
      "Changing the password at the backend failed:",
      response?.status,
      error,
    );
    // The answer may have been lost after the change, which has then ended the session.
    return {
      error:
        "The server is unavailable. If trying again leads to the sign-in page, use your new password there.",
    };
  }

  await storeSessionId(sessionId);
  redirect("/");
}

async function storeSessionId(sessionId: string) {
  // Several proxies in a row can send a list such as "https, http". The first entry is the browser's side.
  // Next.js sets the header to "http" when no proxy sent it.
  const protocol = (await headers()).get("X-Forwarded-Proto")?.split(",")[0];
  (await cookies()).set(SESSION_COOKIE, sessionId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE_SECONDS,
    secure: protocol?.trim() === "https",
  });
}

export async function signOut() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE)?.value;
  if (sessionId) {
    const { error, response } = await api.signOut({
      ...backendOptions(),
      headers: { [SESSION_HEADER]: sessionId },
    });
    // 401 means that the session has already ended.
    if (!response?.ok && response?.status !== 401) {
      // Without the cookie nobody can use the session any more, and it ends by itself.
      console.error("Ending the session failed:", response?.status, error);
    }
  }
  cookieStore.delete(SESSION_COOKIE);
  redirect("/sign-in");
}
