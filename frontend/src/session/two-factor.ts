import { redirect } from "next/navigation";
import { backendOptions } from "@/api/backend";
import { twoFactor, type TwoFactorResponse } from "@/api/generated";
import { sessionHeaders } from "./session";

/** Whether the signed-in person uses two-factor sign-in, and how many recovery codes they have left. */
export async function fetchTwoFactor(): Promise<TwoFactorResponse> {
  const { data, error, response } = await twoFactor({
    ...backendOptions(),
    headers: await sessionHeaders(),
  });
  if (response?.status === 401) {
    redirect("/sign-in");
  }
  if (!data) {
    throw new Error("Reading the two-factor sign-in from the backend failed.", {
      cause: error,
    });
  }
  return data;
}
