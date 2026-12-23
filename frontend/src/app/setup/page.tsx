import { fetchCurrencies } from "@/household/currencies";
import { requireSession } from "@/session/session";
import { SetupForm } from "./setup-form";

export default async function SetupPage() {
  await requireSession("/setup");
  const currencies = await fetchCurrencies();

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center gap-6 p-4">
      <h1 className="text-3xl font-semibold tracking-tight">
        Set up your household
      </h1>
      <SetupForm currencies={currencies} />
    </main>
  );
}
