"use server";

import { redirect } from "next/navigation";
import { backendOptions } from "@/api/backend";
import * as api from "@/api/generated";
import type { MemberWithPassword } from "@/api/generated";
import { sessionHeaders } from "@/session/session";

/** What was entered, so that the form can show it again next to the error. */
export type SetUpHouseholdState = {
  ownerDisplayName: string;
  name: string;
  baseCurrency: string;
  error?: string;
};

export async function setUpHousehold(
  _previous: SetUpHouseholdState,
  form: FormData,
): Promise<SetUpHouseholdState> {
  const entered = {
    ownerDisplayName: String(form.get("ownerDisplayName") ?? ""),
    name: String(form.get("name") ?? ""),
    baseCurrency: String(form.get("baseCurrency") ?? ""),
  };

  const { error, response } = await api.setUpHousehold({
    ...backendOptions(),
    headers: await sessionHeaders(),
    body: entered,
  });
  if (response?.status === 401) {
    redirect("/sign-in");
  }
  // 403: already set up, perhaps by an earlier attempt whose answer was lost. Home leads to the right page.
  if (response?.ok || response?.status === 403) {
    redirect("/");
  }
  // The backend knows the rules, and its reason is written for people.
  if (response?.status === 400 && error?.detail) {
    return { ...entered, error: error.detail };
  }
  console.error(
    "Setting up the household at the backend failed:",
    response?.status,
    error,
  );
  return {
    ...entered,
    error: "The server is unavailable. Try again in a moment.",
  };
}

/** What was entered, so that the form can show it again next to the error, or the new member. */
export type AddMemberState = {
  displayName: string;
  username: string;
  error?: string;
  added?: MemberWithPassword;
};

export async function addMember(form: FormData): Promise<AddMemberState> {
  const entered = {
    displayName: String(form.get("displayName") ?? ""),
    username: String(form.get("username") ?? ""),
  };

  const { data, error, response } = await api.addMember({
    ...backendOptions(),
    headers: await sessionHeaders(),
    body: entered,
  });
  if (data?.temporaryPassword) {
    // Doesn't refresh the page: if that failed, the error page would replace the password.
    return { ...entered, added: data };
  }
  if (response?.status === 401) {
    redirect("/sign-in");
  }
  // The backend knows the rules, and its reason is written for people.
  if (
    (response?.status === 400 || response?.status === 409) &&
    error?.detail
  ) {
    return { ...entered, error: error.detail };
  }
  console.error(
    "Adding a member at the backend failed:",
    response?.status,
    error,
  );
  return {
    ...entered,
    // The answer may have been lost after the member was added.
    error:
      "The server is unavailable. The member may have been added anyway, so check the list before you try again.",
  };
}
