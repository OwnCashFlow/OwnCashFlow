import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { backendOptions } from "@/api/backend";
import { session, type SessionResponse } from "@/api/generated";

export const SESSION_COOKIE = "owncashflow_session";
export const SESSION_HEADER = "X-Auth-Token";

/** Returns undefined when nobody is signed in. Throws when the backend gives no usable answer. */
export async function fetchSession(): Promise<SessionResponse | undefined> {
  const sessionId = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!sessionId) {
    return undefined;
  }
  const { data, error, response } = await session({
    ...backendOptions(),
    headers: { [SESSION_HEADER]: sessionId },
  });
  if (response?.status === 401) {
    return undefined;
  }
  // The types are not checked at runtime, and BACKEND_URL may point to something else.
  if (!data?.user) {
    throw new Error("Reading the session from the backend failed.", {
      cause: error,
    });
  }
  return data;
}

/** Pages for what a person has to do before using the app. */
type RequiredStep = "/change-password";

/**
 * For every page that isn't public: leads to /sign-in when nobody is signed in, and to the step that the
 * person still has to do. The page of such a step passes its own path, and is shown only while it is needed.
 */
export async function requireSession(
  page?: RequiredStep,
): Promise<SessionResponse> {
  const session = (await fetchSession()) ?? redirect("/sign-in");
  const step: RequiredStep | undefined = session.passwordChangeRequired
    ? "/change-password"
    : undefined;
  if (step !== page) {
    redirect(step ?? "/");
  }
  return session;
}
