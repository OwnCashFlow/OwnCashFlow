import { getTranslations } from "next-intl/server";
import { ChangePasswordForm } from "@/session/change-password-form";
import { requireSession } from "@/session/session";
import { fetchTwoFactor } from "@/session/two-factor";
import { NameForm } from "./name-form";
import { TwoFactorSection } from "./two-factor-section";

export default async function AccountPage() {
  const { user, minPasswordLength } = await requireSession();
  const twoFactor = await fetchTwoFactor();
  const t = await getTranslations();

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-8">
      <h1 className="text-3xl font-semibold tracking-tight">{t("account.title")}</h1>
      <NameForm displayName={user.displayName} />
      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold tracking-tight">
          {t("password.changeTitle")}
        </h2>
        <ChangePasswordForm
          username={user.username}
          minPasswordLength={minPasswordLength}
          askCurrent
        />
      </section>
      <TwoFactorSection username={user.username} {...twoFactor} />
    </main>
  );
}
