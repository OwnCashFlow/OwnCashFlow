"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { backendOptions } from "@/api/backend";
import * as api from "@/api/generated";
import { setCookie } from "@/lib/cookies";
import { SESSION_COOKIE, SESSION_HEADER, sessionHeaders } from "./session";

export type SignInResult = {
  username: string;
  /** The password was right, but a code is missing or was refused. */
  codeRequired?: boolean;
  error?: string;
};

/** The answer never contains the password or the code. */
export async function signIn(form: FormData): Promise<SignInResult> {
  // Phone keyboards add a space after a suggested word.
  const username = String(form.get("username") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const code = form.get("code")?.toString();
  // Only the second step sends a code, and its problems leave the person there.
  const codeRequired = code !== undefined;

  const { error, response } = await api.signIn({
    ...backendOptions(),
    // The backend ends the previous session, whose ID is about to be lost.
    headers: await sessionHeaders(),
    body: { username, password, code },
  });
  if (response?.status === 401) {
    if (error?.code !== "code-required" && error?.code !== "wrong-code") {
      return { username, error: "Wrong username or password." };
    }
    return {
      username,
      codeRequired: true,
      error: codeRequired
        ? "The code is wrong or was already used. Try the next one."
        : undefined,
    };
  }
  if (response?.status === 429) {
    return {
      username,
      codeRequired,
      error: codeRequired
        ? "Too many failed attempts. It can take up to 24 hours until you can try again."
        : "Too many failed attempts. Try again later.",
    };
  }
  const sessionId = response?.ok && response.headers.get(SESSION_HEADER);
  if (!sessionId) {
    console.error("Signing in at the backend failed:", response?.status, error);
    return {
      username,
      codeRequired,
      error: "The server is unavailable. Try again in a moment.",
    };
  }

  await setCookie(SESSION_COOKIE, sessionId);
  redirect("/");
}

export type ChangePasswordState = { error?: string; changed?: boolean };

/** The backend doesn't ask for the current password while a change is required. */
export async function replaceTemporaryPassword(
  _previous: ChangePasswordState,
  form: FormData,
): Promise<ChangePasswordState> {
  const state = await sendNewPassword(form);
  if (state.changed) {
    redirect("/");
  }
  return state;
}

export async function changePassword(
  _previous: ChangePasswordState,
  form: FormData,
): Promise<ChangePasswordState> {
  return sendNewPassword(form, String(form.get("currentPassword") ?? ""));
}

async function sendNewPassword(
  form: FormData,
  currentPassword?: string,
): Promise<ChangePasswordState> {
  const newPassword = String(form.get("newPassword") ?? "");
  if (newPassword !== form.get("repeatedPassword")) {
    return { error: "The two passwords are not the same." };
  }

  const { error, response } = await api.changePassword({
    ...backendOptions(),
    headers: await sessionHeaders(),
    body: { currentPassword, newPassword },
  });
  if (response?.status === 401) {
    redirect("/sign-in");
  }
  // The backend knows the rules, and its reason is written for people.
  if (response?.status === 400 && error?.code && error.detail) {
    return { error: error.detail };
  }
  if (response?.status === 429) {
    return { error: "Too many wrong passwords. Try again later." };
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

  await setCookie(SESSION_COOKIE, sessionId);
  return { changed: true };
}

/** The name to show in the form: the stored one, or what was entered next to the error. */
export type ChangeNameState = {
  displayName: string;
  error?: string;
  saved?: boolean;
};

export async function changeName(
  _previous: ChangeNameState,
  form: FormData,
): Promise<ChangeNameState> {
  const displayName = String(form.get("displayName") ?? "");

  const { data, error, response } = await api.changeAccount({
    ...backendOptions(),
    headers: await sessionHeaders(),
    body: { displayName },
  });
  if (data) {
    // Home and the member list show the name too, and the browser may have kept them.
    revalidatePath("/", "layout");
    return { displayName: data.displayName, saved: true };
  }
  if (response?.status === 401) {
    redirect("/sign-in");
  }
  // The backend knows the rules, and its reason is written for people.
  if (response?.status === 400 && error?.detail) {
    return { displayName, error: error.detail };
  }
  console.error(
    "Changing the name at the backend failed:",
    response?.status,
    error,
  );
  return {
    displayName,
    error: "The server is unavailable. Try again in a moment.",
  };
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
