import { Button } from "@/components/ui/button";
import { signOut } from "@/session/actions";
import { ChangePasswordForm } from "@/session/change-password-form";
import { requireSession } from "@/session/session";

export default async function ChangePasswordPage() {
  const { user } = await requireSession("/change-password");

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center gap-6 p-4">
      <h1 className="text-3xl font-semibold tracking-tight">
        Choose your own password
      </h1>
      <ChangePasswordForm username={user.username} />
      <form action={signOut}>
        <Button type="submit" variant="outline" size="lg" className="w-full">
          Sign out
        </Button>
      </form>
    </main>
  );
}
