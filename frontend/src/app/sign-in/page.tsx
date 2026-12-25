import { redirect } from "next/navigation";
import { LogoMark } from "@/components/logo-mark";
import { LanguageButtons } from "@/i18n/language-buttons";
import { fetchSession } from "@/session/session";
import { SignInForm } from "./sign-in-form";

export default async function SignInPage() {
  // When the backend is unavailable, the form says so after an attempt.
  const session = await fetchSession().catch(() => undefined);
  if (session) {
    redirect("/");
  }

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center gap-6 p-4">
      <div className="flex items-center gap-3">
        <LogoMark className="size-10" />
        <h1 className="text-3xl font-semibold tracking-tight">OwnCashFlow</h1>
      </div>
      <SignInForm />
      <LanguageButtons />
    </main>
  );
}
