"use server";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { backendOptions } from "@/api/backend";
import * as api from "@/api/generated";
import type { EntryResponse } from "@/api/generated";
import { sessionHeaders } from "@/session/session";
import type { RateDirection } from "./money";
import { monthOf, type Month } from "./month";
import { pathOfPeriod } from "./period";
import type { EntryType } from "./type";

/** As entered, except that the numbers have a decimal point. */
export type EnteredEntry = {
  type: EntryType;
  amount: string;
  currency: string;
  /** Only for a foreign currency. */
  exchangeRate?: string;
  rateDirection?: RateDirection;
  categoryId?: string;
  note: string;
  date: string;
  memberId: string;
};

/**
 * Leads to the home page, which confirms what was saved, and returns only when that failed.
 * With addAnother, the person stays on the form, and it returns the new entry to confirm there.
 */
export async function addEntry(
  householdId: string,
  entry: EnteredEntry,
  addAnother = false,
): Promise<{ added: EntryResponse } | { error: string }> {
  const { data, error, response } = await api.addEntry({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId },
    body: entry,
  });
  if (data) {
    // The browser may have kept the home page and the lists without the new entry.
    revalidatePath("/", "layout");
    if (addAnother) {
      return { added: data };
    }
    // Going back must not lead to the form again.
    redirect(`/?added=${data.id}`, RedirectType.replace);
  }
  if (response?.status === 401) {
    redirect("/sign-in");
  }
  // The backend knows the rules, and its reason is written for people.
  // 404: someone from another household has signed in since the form was opened.
  if ((response?.status === 400 || response?.status === 404) && error?.detail) {
    return { error: error.detail };
  }
  console.error(
    "Adding an entry at the backend failed:",
    response?.status,
    error,
  );
  return {
    // The answer may have been lost after the entry was saved.
    error:
      "The server is unavailable. The entry may have been saved anyway. If you save it again, check the home page for a duplicate.",
  };
}

/** Leads to the month of the entry. Returns only when saving failed. */
export async function changeEntry(
  householdId: string,
  id: string,
  entry: EnteredEntry,
): Promise<{ error: string }> {
  const { data, error, response } = await api.changeEntry({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId, id },
    body: entry,
  });
  if (data) {
    leaveFor(monthOf(data.date));
  }
  if (response?.status === 401) {
    redirect("/sign-in");
  }
  // The backend knows the rules, and its reason is written for people.
  if ((response?.status === 400 || response?.status === 404) && error?.detail) {
    return { error: error.detail };
  }
  console.error(
    "Changing an entry at the backend failed:",
    response?.status,
    error,
  );
  return {
    // The answer may have been lost. Repeating is harmless, because it replaces everything.
    error:
      "The server is unavailable. The change may have been saved anyway. You can safely try again.",
  };
}

/** Leads to the month, which is that of the entry. Returns only when deleting failed. */
export async function deleteEntry(
  householdId: string,
  id: string,
  month: Month,
): Promise<{ error: string }> {
  const { error, response } = await api.deleteEntry({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId, id },
  });
  // 404: already deleted, perhaps by an earlier attempt whose answer was lost.
  if (response?.ok || response?.status === 404) {
    leaveFor(month);
  }
  if (response?.status === 401) {
    redirect("/sign-in");
  }
  console.error(
    "Deleting an entry at the backend failed:",
    response?.status,
    error,
  );
  return {
    error:
      "The server is unavailable. The entry may have been deleted anyway. You can safely try again.",
  };
}

function leaveFor(month: Month): never {
  // The browser may have kept the lists without the change.
  revalidatePath("/", "layout");
  // Going back must not lead to the form again.
  redirect(
    pathOfPeriod("/entries", { unit: "month", value: month }),
    RedirectType.replace,
  );
}
