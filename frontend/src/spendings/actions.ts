"use server";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { backendOptions } from "@/api/backend";
import * as api from "@/api/generated";
import type { SpendingResponse } from "@/api/generated";
import { sessionHeaders } from "@/session/session";
import type { RateDirection } from "./money";
import { monthOf, type Month } from "./month";
import { pathOfPeriod } from "./period";

/** As entered, except that the numbers have a decimal point. */
export type EnteredSpending = {
  amount: string;
  currency: string;
  /** Only for a foreign currency. */
  exchangeRate?: string;
  rateDirection?: RateDirection;
  categoryId?: string;
  note: string;
  spentOn: string;
  paidBy: string;
};

/**
 * Leads to the home page, which confirms what was saved, and returns only when that failed.
 * With addAnother, the person stays on the form, and it returns the new spending to confirm there.
 */
export async function addSpending(
  householdId: string,
  spending: EnteredSpending,
  addAnother = false,
): Promise<{ added: SpendingResponse } | { error: string }> {
  const { data, error, response } = await api.addSpending({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId },
    body: spending,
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
    "Adding a spending at the backend failed:",
    response?.status,
    error,
  );
  return {
    // The answer may have been lost after the spending was saved.
    error:
      "The server is unavailable. The spending may have been saved anyway. If you save it again, check the home page for a duplicate.",
  };
}

/** Leads to the month of the spending. Returns only when saving failed. */
export async function changeSpending(
  householdId: string,
  id: string,
  spending: EnteredSpending,
): Promise<{ error: string }> {
  const { data, error, response } = await api.changeSpending({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId, id },
    body: spending,
  });
  if (data) {
    leaveFor(monthOf(data.spentOn));
  }
  if (response?.status === 401) {
    redirect("/sign-in");
  }
  // The backend knows the rules, and its reason is written for people.
  if ((response?.status === 400 || response?.status === 404) && error?.detail) {
    return { error: error.detail };
  }
  console.error(
    "Changing a spending at the backend failed:",
    response?.status,
    error,
  );
  return {
    // The answer may have been lost. Repeating is harmless, because it replaces everything.
    error:
      "The server is unavailable. The change may have been saved anyway. You can safely try again.",
  };
}

/** Leads to the month, which is that of the spending. Returns only when deleting failed. */
export async function deleteSpending(
  householdId: string,
  id: string,
  month: Month,
): Promise<{ error: string }> {
  const { error, response } = await api.deleteSpending({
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
    "Deleting a spending at the backend failed:",
    response?.status,
    error,
  );
  return {
    error:
      "The server is unavailable. The spending may have been deleted anyway. You can safely try again.",
  };
}

function leaveFor(month: Month): never {
  // The browser may have kept the lists without the change.
  revalidatePath("/", "layout");
  // Going back must not lead to the form again.
  redirect(
    pathOfPeriod("/spendings", { unit: "month", value: month }),
    RedirectType.replace,
  );
}
