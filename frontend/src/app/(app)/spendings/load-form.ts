import type { SpendingResponse } from "@/api/generated";
import { fetchCategories } from "@/categories/categories";
import { fetchCurrencies, type Currency } from "@/household/currencies";
import { fetchMembers } from "@/household/members";
import type { Language } from "@/i18n/language";
import { fetchLastRates } from "@/spendings/spendings";

/**
 * Runs on the server only. What the form offers to choose from. A spending being edited keeps its currency,
 * category and payer on offer, even if they are no longer in use.
 */
export async function loadForm(
  baseCurrency: string,
  language: Language,
  spending?: SpendingResponse,
) {
  const [categories, members, currencies, lastRates] = await Promise.all([
    fetchCategories(language),
    fetchMembers(language),
    fetchCurrencies(language),
    fetchLastRates(),
  ]);
  const used = lastRates.map(({ currency }) => currency);
  return {
    baseCurrency,
    lastRates,
    currencies: sorted(currencies, baseCurrency, used, spending?.currency),
    categories: categories.filter(
      ({ id, archived }) => !archived || id === spending?.category?.id,
    ),
    members: members.filter(
      ({ userId, active }) => active || userId === spending?.paidBy.userId,
    ),
  };
}

/** The base currency first, then that of the spending being edited, then those the household has used. */
function sorted(
  currencies: Currency[],
  baseCurrency: string,
  used: string[],
  current = baseCurrency,
): Currency[] {
  const first = [...new Set([baseCurrency, current])];
  const others = currencies.filter(({ code }) => !first.includes(code));
  return [
    ...first.map(
      (code) =>
        currencies.find((currency) => currency.code === code) ??
        formerCurrency(code),
    ),
    ...others.filter(({ code }) => used.includes(code)),
    ...others.filter(({ code }) => !used.includes(code)),
  ];
}

/** It stays in use after it has left the backend's list, which then can't say how many decimals it has. */
function formerCurrency(code: string): Currency {
  return {
    code,
    name: code,
    decimals:
      new Intl.NumberFormat("en", {
        style: "currency",
        currency: code,
      }).resolvedOptions().maximumFractionDigits ?? 2,
  };
}
