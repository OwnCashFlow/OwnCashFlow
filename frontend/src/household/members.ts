import { backendOptions } from "@/api/backend";
import { members, type Member } from "@/api/generated";
import { sessionHeaders } from "@/session/session";

/** Runs on the server only. The members of the household of the person who is signed in. */
export async function fetchMembers(): Promise<Member[]> {
  const { data, error } = await members({
    ...backendOptions(),
    headers: await sessionHeaders(),
  });
  if (!data) {
    throw new Error("Reading the members from the backend failed.", {
      cause: error,
    });
  }
  return data;
}
