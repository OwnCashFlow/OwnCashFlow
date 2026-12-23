import { ChangePasswordForm } from "@/session/change-password-form";
import { requireSession } from "@/session/session";
import { NameForm } from "./name-form";

export default async function AccountPage() {
  const { user } = await requireSession();

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-8">
      <h1 className="text-3xl font-semibold tracking-tight">Account</h1>
      <NameForm displayName={user.displayName} />
      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold tracking-tight">
          Change password
        </h2>
        <ChangePasswordForm username={user.username} askCurrent />
      </section>
    </main>
  );
}
