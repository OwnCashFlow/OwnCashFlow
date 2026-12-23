"use server";

import { redirect } from "next/navigation";
import { backendOptions } from "@/api/backend";
import * as api from "@/api/generated";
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
