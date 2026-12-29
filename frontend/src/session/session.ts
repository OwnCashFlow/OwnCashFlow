import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { backendOptions } from "@/api/backend";
import { session, type SessionResponse } from "@/api/generated";

export const SESSION_COOKIE = "owncashflow_session";
export const SESSION_HEADER = "X-Auth-Token";

/** Tells the backend who sends the request. Empty when nobody is signed in. */
export async function sessionHeaders(): Promise<Record<string, string>> {
  const sessionId = (await cookies()).get(SESSION_COOKIE)?.value;
  return sessionId ? { [SESSION_HEADER]: sessionId } : {};
}

/**
 * Returns undefined when nobody is signed in. Throws when the backend gives no usable answer. The layout and the
 * page both need it, so it is cached while they are made.
 */
export const fetchSession = cache(async (): Promise<
  SessionResponse | undefined
> => {
  const headers = await sessionHeaders();
  if (!headers[SESSION_HEADER]) {
    return undefined;
  }
  const { data, error, response } = await session({
    ...backendOptions(),
    headers,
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
});

/** Pages for what a person has to do before using the app. */
type RequiredStep = "/change-password" | "/setup" | "/log-notice";

/** The session of someone who belongs to a household. */
type MemberSession = SessionResponse & {
  household: NonNullable<SessionResponse["household"]>;
};

/** Only the owner, and only while the log is turned on on the server. The backend enforces both. */
export function canSeeLog({
  role,
  logEnabled,
}: MemberSession["household"]): boolean {
  return role === "OWNER" && logEnabled;
}

/**
 * For every page that isn't public: leads to /sign-in when nobody is signed in, and to the step that the
 * person still has to do. The page of such a step passes its own path, and is shown only while it is needed.
 */
export async function requireSession(): Promise<MemberSession>;
export async function requireSession(
  page: "/log-notice",
): Promise<MemberSession>;
export async function requireSession(
  page: RequiredStep,
): Promise<SessionResponse>;
export async function requireSession(
  page?: RequiredStep,
): Promise<SessionResponse> {
  const session = (await fetchSession()) ?? redirect("/sign-in");
  const step: RequiredStep | undefined = session.passwordChangeRequired
    ? "/change-password"
    : !session.household
      ? "/setup"
      : session.household.logNoticeRequired
        ? "/log-notice"
        : undefined;
  if (step !== page) {
    redirect(step ?? "/");
  }
  return session;
}
