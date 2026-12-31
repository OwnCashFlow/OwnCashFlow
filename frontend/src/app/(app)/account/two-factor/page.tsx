import { requireSession } from "@/session/session";
import { TurnOnForm } from "./turn-on-form";

/**
 * Doesn't redirect when two-factor sign-in is already on: Next.js renders the page again right after turning it on,
 * and the recovery codes would be gone. The backend refuses to start twice.
 */
export default async function TurnOnTwoFactorPage() {
  const { user } = await requireSession();

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-6 p-4 sm:p-8">
      <TurnOnForm username={user.username} />
    </main>
  );
}
