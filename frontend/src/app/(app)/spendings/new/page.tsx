import { getLocale, getTranslations } from "next-intl/server";
import { fetchCategories } from "@/categories/categories";
import { fetchCurrencies, type Currency } from "@/household/currencies";
import { fetchMembers } from "@/household/members";
import { requireSession } from "@/session/session";
import { fetchLastRates } from "@/spendings/spendings";
import { SpendingForm } from "./spending-form";

export default async function AddSpendingPage() {
  const { user, household } = await requireSession();
  const language = await getLocale();
  const [categories, members, currencies, lastRates] = await Promise.all([
    fetchCategories(language),
    fetchMembers(language),
    fetchCurrencies(language),
    fetchLastRates(),
  ]);
  const t = await getTranslations("spendingForm");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-8">
      <h1 className="text-3xl font-semibold tracking-tight">{t("addTitle")}</h1>
      <SpendingForm
        currencies={sorted(
          currencies,
          household.baseCurrency,
          lastRates.map(({ currency }) => currency),
        )}
        baseCurrency={household.baseCurrency}
        lastRates={lastRates}
        categories={categories.filter(({ archived }) => !archived)}
        members={members.filter(({ active }) => active)}
        userId={user.id}
      />
    </main>
  );
}

/** The base currency first, then those the household has used. */
function sorted(
  currencies: Currency[],
  baseCurrency: string,
  used: string[],
): Currency[] {
  const base = currencies.find(({ code }) => code === baseCurrency) ?? {
    // It stays in use after it has left the backend's list, which then can't say how many decimals it has.
    code: baseCurrency,
    name: baseCurrency,
    decimals:
      new Intl.NumberFormat("en", {
        style: "currency",
        currency: baseCurrency,
      }).resolvedOptions().maximumFractionDigits ?? 2,
  };
  const foreign = currencies.filter(({ code }) => code !== baseCurrency);
  return [
    base,
    ...foreign.filter(({ code }) => used.includes(code)),
    ...foreign.filter(({ code }) => !used.includes(code)),
  ];
}
