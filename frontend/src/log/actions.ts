"use server";

import { redirect, RedirectType } from "next/navigation";
import { backendOptions } from "@/api/backend";
import * as api from "@/api/generated";
import { sessionHeaders } from "@/session/session";

export type ConfirmLogNoticeState = { error?: string };

/** Remembers that the person signed in has read the notice about the log. */
export async function confirmLogNotice(
  householdId: string,
): Promise<ConfirmLogNoticeState> {
  const { error, response } = await api.confirmLogNotice({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId },
  });
  if (response?.status === 401) {
    redirect("/sign-in");
  }
  // 404: someone from another household has signed in since the page was opened. Home leads to the right page.
  if (response?.ok || response?.status === 404) {
    // Replaces the notice, so that Back doesn't show it again.
    redirect("/", RedirectType.replace);
  }
  console.error(
    "Confirming the notice at the backend failed:",
    response?.status,
    error,
  );
  return { error: "The server is unavailable. Try again in a moment." };
}
