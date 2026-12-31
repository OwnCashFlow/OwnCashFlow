import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { signOut } from "@/session/actions";
import { ChangePasswordForm } from "@/session/change-password-form";
import { requireSession } from "@/session/session";

export default async function ChangePasswordPage() {
  const { user, minPasswordLength } = await requireSession("/change-password");
  const t = await getTranslations();

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center gap-6 p-4">
      <h1 className="text-3xl font-semibold tracking-tight">
        {t("password.replaceTitle")}
      </h1>
      <ChangePasswordForm
        username={user.username}
        minPasswordLength={minPasswordLength}
      />
      <form action={signOut}>
        <Button type="submit" variant="outline" size="lg" className="w-full">
          {t("menu.signOut")}
        </Button>
      </form>
    </main>
  );
}
