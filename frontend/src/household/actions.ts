"use server";

import { redirect } from "next/navigation";
import { backendOptions } from "@/api/backend";
import * as api from "@/api/generated";
import type { MemberWithPassword, ProblemDetail } from "@/api/generated";
import type { Language } from "@/i18n/language";
import { sessionHeaders } from "@/session/session";

/** What was entered, so that the form can show it again next to the error. */
export type SetUpHouseholdState = {
  ownerDisplayName: string;
  name: string;
  baseCurrency: string;
  /** Of the first categories, whatever the language of the interface. */
  language: Language;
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
    // The backend refuses anything else.
    language: String(form.get("language") ?? "") as Language,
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

export async function addMember(
  householdId: string,
  form: FormData,
): Promise<AddMemberState> {
  const entered = {
    displayName: String(form.get("displayName") ?? ""),
    username: String(form.get("username") ?? ""),
  };

  const { data, error, response } = await api.addMember({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId },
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
  // 404: someone from another household has signed in since the page was opened.
  if (response && [400, 404, 409].includes(response.status) && error?.detail) {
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

/** Empty after a success without anything to show. */
export type ManageMemberState = {
  error?: string;
  reset?: MemberWithPassword;
};

export async function resetPassword(
  householdId: string,
  userId: string,
): Promise<ManageMemberState> {
  const { data, error, response } = await api.resetPassword({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId, userId },
  });
  if (data?.temporaryPassword) {
    return { reset: data };
  }
  return managingFailed(response, error);
}

export async function setMemberActive(
  householdId: string,
  userId: string,
  active: boolean,
): Promise<ManageMemberState> {
  const { data, error, response } = await api.changeMember({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId, userId },
    body: { active },
  });
  if (data) {
    return {};
  }
  return managingFailed(response, error);
}

export async function turnOffTwoFactor(
  householdId: string,
  userId: string,
): Promise<ManageMemberState> {
  const { error, response } = await api.turnOffMemberTwoFactor({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId, userId },
  });
  if (response?.ok) {
    return {};
  }
  return managingFailed(response, error);
}

function managingFailed(
  response: Response | undefined,
  error: ProblemDetail | undefined,
): ManageMemberState {
  if (response?.status === 401) {
    redirect("/sign-in");
  }
  // The backend knows the rules, and its reason is written for people.
  if (
    (response?.status === 404 || response?.status === 409) &&
    error?.detail
  ) {
    return { error: error.detail };
  }
  console.error(
    "Changing a member at the backend failed:",
    response?.status,
    error,
  );
  return {
    // The answer may have been lost. Every change can be repeated: a second reset gives another password.
    error:
      "The server is unavailable. The change may have been made anyway. You can safely try again.",
  };
}
