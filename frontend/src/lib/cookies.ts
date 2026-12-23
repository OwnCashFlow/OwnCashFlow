import { cookies, headers } from "next/headers";

// The most that browsers allow.
const MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

/** Keeps a value in the browser that only the server can read. For server actions. */
export async function setCookie(name: string, value: string) {
  // Several proxies in a row can send a list such as "https, http". The first entry is the browser's side.
  // Next.js sets the header to "http" when no proxy sent it.
  const protocol = (await headers()).get("X-Forwarded-Proto")?.split(",")[0];
  (await cookies()).set(name, value, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
    secure: protocol?.trim() === "https",
  });
}
