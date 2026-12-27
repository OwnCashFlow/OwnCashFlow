import type { Household, EntryResponse } from "@/api/generated";
import { fetchCategories } from "@/categories/categories";
import { fetchLastRates } from "@/entries/entries";
import { fetchCurrencies, type Currency } from "@/household/currencies";
import { fetchMembers } from "@/household/members";
import type { Language } from "@/i18n/language";

/**
 * Runs on the server only. What the form offers to choose from. An entry being edited keeps its currency,
 * category and member on offer, even if they are no longer in use.
 */
export async function loadForm(
  { id: householdId, baseCurrency }: Household,
  language: Language,
  entry?: EntryResponse,
) {
  const [categories, members, currencies, lastRates] = await Promise.all([
    fetchCategories(householdId, language),
    fetchMembers(householdId, language),
    fetchCurrencies(language),
    fetchLastRates(householdId),
  ]);
  // An entry keeps its type, and with it the kind of its category.
  const offeredKind = entry?.type === "INCOME" ? "INCOME" : "SPENDING";
  const used = lastRates.map(({ currency }) => currency);
  return {
    householdId,
    baseCurrency,
    lastRates,
    currencies: sorted(currencies, baseCurrency, used, entry?.currency),
    categories: categories.filter(
      ({ id, kind, archived }) =>
        kind === offeredKind && (!archived || id === entry?.category?.id),
    ),
    members: members.filter(
      ({ userId, active }) => active || userId === entry?.member.userId,
    ),
  };
}

/** The base currency first, then that of the entry being edited, then those the household has used. */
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
