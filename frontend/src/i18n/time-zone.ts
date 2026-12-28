import { cookies } from "next/headers";

export const TIME_ZONE_COOKIE = "owncashflow_time_zone";

/** Whether the server can show times in it. Anyone can put anything into the cookie. */
export function isTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || !value) {
    return false;
  }
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** The time zone of the browser, or UTC until the browser has told it. Runs on the server only. */
export async function currentTimeZone(): Promise<string> {
  const timeZone = (await cookies()).get(TIME_ZONE_COOKIE)?.value;
  return isTimeZone(timeZone) ? timeZone : "UTC";
}
