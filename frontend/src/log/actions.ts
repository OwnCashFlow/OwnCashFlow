"use server";

import { redirect, RedirectType } from "next/navigation";
import { backendOptions } from "@/api/backend";
import * as api from "@/api/generated";
import { fetchSession, sessionHeaders } from "@/session/session";

export type ConfirmLogNoticeState = { error?: string };

const UNAVAILABLE = "The server is unavailable. Try again in a moment.";

/** Remembers that the person whom the page was made for has read the notice about the log. */
export async function confirmLogNotice(
  userId: string,
): Promise<ConfirmLogNoticeState> {
  let session;
  try {
    session = await fetchSession();
  } catch (error) {
    console.error("Confirming the notice failed:", error);
    return { error: UNAVAILABLE };
  }
  if (!session) {
    redirect("/sign-in");
  }
  // Someone else may have signed in since, and must see the notice too. Home leads there.
  if (session.user.id !== userId || !session.household) {
    redirect("/", RedirectType.replace);
  }

  const { error, response } = await api.confirmLogNotice({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId: session.household.id },
  });
  if (response?.status === 401) {
    redirect("/sign-in");
  }
  if (response?.ok) {
    // Replaces the notice, so that Back doesn't show it again.
    redirect("/", RedirectType.replace);
  }
  console.error(
    "Confirming the notice at the backend failed:",
    response?.status,
    error,
  );
  return { error: UNAVAILABLE };
}
