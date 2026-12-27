"use server";

import { redirect } from "next/navigation";
import { backendOptions } from "@/api/backend";
import * as api from "@/api/generated";
import type { ProblemDetail } from "@/api/generated";
import { sessionHeaders } from "@/session/session";
import type { CategoryKind } from "./kind";

/** Without an error, the change was made. */
export type ChangeCategoryState = { error?: string };

export async function addCategory(
  householdId: string,
  kind: CategoryKind,
  name: string,
): Promise<ChangeCategoryState> {
  const { data, error, response } = await api.addCategory({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId },
    body: { kind, name },
  });
  return data ? {} : changeFailed(response, error);
}

export async function renameCategory(
  householdId: string,
  id: string,
  name: string,
): Promise<ChangeCategoryState> {
  return changeCategory(householdId, id, { name });
}

export async function setCategoryArchived(
  householdId: string,
  id: string,
  archived: boolean,
): Promise<ChangeCategoryState> {
  return changeCategory(householdId, id, { archived });
}

async function changeCategory(
  householdId: string,
  id: string,
  change: api.ChangeCategoryRequest,
): Promise<ChangeCategoryState> {
  const { data, error, response } = await api.changeCategory({
    ...backendOptions(),
    headers: await sessionHeaders(),
    path: { householdId, id },
    body: change,
  });
  return data ? {} : changeFailed(response, error);
}

function changeFailed(
  response: Response | undefined,
  error: ProblemDetail | undefined,
): ChangeCategoryState {
  if (response?.status === 401) {
    redirect("/sign-in");
  }
  // The backend knows the rules, and its reason is written for people.
  if (response && [400, 404, 409].includes(response.status) && error?.detail) {
    return { error: error.detail };
  }
  console.error(
    "Changing a category at the backend failed:",
    response?.status,
    error,
  );
  return {
    // The answer may have been lost. Repeating is harmless: names are unique.
    error:
      "The server is unavailable. The change may have been made anyway. You can safely try again.",
  };
}
